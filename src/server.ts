import cors from "cors";
import express from "express";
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

const app = express();
const db = new JsonDB(new Config("data/db", true, true, "/"));

app.use(cors());
app.use(express.json());
app.use(express.static("public"));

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

const PORT = Number(process.env.PORT) || 3000;

export const server = app.listen(PORT, () => {
  console.log(`http://localhost:${PORT}`);
});
