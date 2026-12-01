const messageElement = document.querySelector("#message");
const orderIdElement = document.querySelector("#order-id");
const statusElement = document.querySelector("#status");
const orderId = Number(new URLSearchParams(window.location.search).get("id"));

function renderOrder(order) {
  messageElement.textContent = "Mise à jour en direct";
  orderIdElement.textContent = String(order.id);
  statusElement.textContent = order.status;
}

function handleOrderEvent(event) {
  const order = JSON.parse(event.data);

  if (order.id === orderId) {
    renderOrder(order);
  }
}

async function start() {
  if (!Number.isInteger(orderId) || orderId <= 0) {
    messageElement.textContent = "Identifiant de commande invalide";
    return;
  }

  const response = await fetch(`/orders/${orderId}`);

  if (!response.ok) {
    messageElement.textContent = "Commande introuvable";
    return;
  }

  renderOrder(await response.json());

  const source = new EventSource("/events");
  source.addEventListener("order-status-changed", handleOrderEvent);
  source.addEventListener("order-cancelled", handleOrderEvent);
  source.onerror = () => {
    console.log("Coupure, reconnexion automatique...");
  };
}

start();
