import cors from "cors";
import express, { type Response } from "express";
import { Config, JsonDB } from "node-json-db";

type User = {
  id: number;
  name: string;
  username: string;
  email: string;
};

type Product = {
  id: number;
  name: string;
  stock: number;
};

type Status = "preparing" | "shipped" | "delivered" | "cancelled";

type Order = {
  id: number;
  userId: User["id"];
  productId: Product["id"];
  quantity: number;
  status: Status;
  createdAt: string;
};

type CreateOrderBody = {
  userId?: unknown;
  productId?: unknown;
  quantity?: unknown;
};

type UpdateStatusBody = {
  status?: unknown;
};

const app = express();
const db = new JsonDB(new Config("data/db", true, true, "/"));
const clients = new Set<Response>();
let eventId = 0;

function broadcast(event: string, data: unknown) {
  const message = `id: ${++eventId}\nevent: ${event}\ndata: ${JSON.stringify(data)}\n\n`;

  for (const client of clients) {
    client.write(message);
  }
}

app.use(cors());
app.use(express.json());
app.use(express.static("public"));

app.get("/events", (_req, res) => {
  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    Connection: "keep-alive",
  });
  res.flushHeaders();

  clients.add(res);
  res.on("close", () => clients.delete(res));
});

app.get("/users", async (_req, res) => {
  const users = await db.getObject<User[]>("/users");
  res.json(users);
});

app.get("/products", async (_req, res) => {
  const products = await db.getObject<Product[]>("/products");
  res.json(products);
});

app.get("/orders", async (_req, res) => {
  const orders = await db.getObject<Order[]>("/orders");
  res.json(orders);
});

app.get("/orders/:id", async (req, res) => {
  const id = Number(req.params.id);

  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: "Identifiant invalide" });
  }

  const orders = await db.getObject<Order[]>("/orders");
  const order = orders.find((item) => item.id === id);

  if (!order) {
    return res.status(404).json({ error: "Commande introuvable" });
  }

  res.json(order);
});

app.post("/orders", async (req, res) => {
  const body = req.body as CreateOrderBody | null | undefined;

  if (
    !body ||
    typeof body.userId !== "number" ||
    typeof body.productId !== "number" ||
    typeof body.quantity !== "number" ||
    !Number.isInteger(body.userId) ||
    !Number.isInteger(body.productId) ||
    !Number.isInteger(body.quantity) ||
    body.userId <= 0 ||
    body.productId <= 0 ||
    body.quantity <= 0
  ) {
    return res.status(400).json({ error: "Données invalides" });
  }

  const users = await db.getObject<User[]>("/users");
  const products = await db.getObject<Product[]>("/products");
  const orders = await db.getObject<Order[]>("/orders");

  const user = users.find((item) => item.id === body.userId);
  if (!user) {
    return res.status(404).json({ error: "Utilisateur introuvable" });
  }

  const product = products.find((item) => item.id === body.productId);
  if (!product) {
    return res.status(404).json({ error: "Produit introuvable" });
  }

  if (product.stock < body.quantity) {
    return res.status(400).json({ error: "Stock insuffisant" });
  }

  const order: Order = {
    id: orders.length + 1,
    userId: body.userId,
    productId: body.productId,
    quantity: body.quantity,
    status: "preparing",
    createdAt: new Date().toISOString(),
  };

  product.stock -= body.quantity;
  orders.push(order);

  await db.push("/products", products);
  await db.push("/orders", orders);

  broadcast("order-created", order);
  broadcast("stock-changed", product);

  res.status(201).json(order);
});

app.patch("/orders/:id/status", async (req, res) => {
  const id = Number(req.params.id);
  const body = req.body as UpdateStatusBody | null | undefined;

  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: "Identifiant invalide" });
  }

  if (!body || (body.status !== "shipped" && body.status !== "delivered")) {
    return res.status(400).json({ error: "Statut invalide" });
  }

  const orders = await db.getObject<Order[]>("/orders");
  const order = orders.find((item) => item.id === id);

  if (!order) {
    return res.status(404).json({ error: "Commande introuvable" });
  }

  const transitionAllowed =
    (order.status === "preparing" && body.status === "shipped") ||
    (order.status === "shipped" && body.status === "delivered");

  if (!transitionAllowed) {
    return res.status(400).json({ error: "Transition interdite" });
  }

  order.status = body.status;
  await db.push("/orders", orders);
  broadcast("order-status-changed", order);

  if (order.status === "shipped") {
    setTimeout(async () => {
      const currentOrders = await db.getObject<Order[]>("/orders");
      const currentOrder = currentOrders.find((item) => item.id === id);

      if (currentOrder?.status === "shipped") {
        currentOrder.status = "delivered";
        await db.push("/orders", currentOrders);
        broadcast("order-status-changed", currentOrder);
      }
    }, 20_000);
  }

  res.json(order);
});

app.patch("/orders/:id/cancel", async (req, res) => {
  const id = Number(req.params.id);

  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: "Identifiant invalide" });
  }

  const orders = await db.getObject<Order[]>("/orders");
  const products = await db.getObject<Product[]>("/products");
  const order = orders.find((item) => item.id === id);

  if (!order) {
    return res.status(404).json({ error: "Commande introuvable" });
  }

  if (order.status !== "preparing") {
    return res.status(400).json({ error: "Annulation interdite" });
  }

  const product = products.find((item) => item.id === order.productId);
  if (!product) {
    return res.status(404).json({ error: "Produit introuvable" });
  }

  order.status = "cancelled";
  product.stock += order.quantity;

  await db.push("/orders", orders);
  await db.push("/products", products);

  broadcast("order-cancelled", order);
  broadcast("stock-changed", product);

  res.json(order);
});

const PORT = Number(process.env.PORT) || 3000;

export const server = app.listen(PORT, () => {
  console.log(`http://localhost:${PORT}`);
});
