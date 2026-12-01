# TP Web Temps Réel

Ce projet permet de créer des commandes et de suivre leur statut en direct avec les SSE.

Dépôt Git : https://github.com/lukaab/tp_web_temps_reel

## Lancer le projet

Il suffit d'avoir Docker puis de lancer :

```bash
docker compose up --build -d
```

Le site est disponible sur http://localhost:3000.

La commande 1 peut être suivie sur http://localhost:3000/tracking.html?id=1

## Routes

- `GET /users` : liste des utilisateurs
- `GET /products` : liste des produits et des stocks.
- `GET /orders` : liste des commandes
- `GET /orders/:id` : récupère une commande.
- `POST /orders` : crée une commande.
- `PATCH /orders/:id/status` : change le statut d'une commande
- `PATCH /orders/:id/cancel` : annule une commande en préparation
- `GET /events` : ouvre le flux SSE.

Pour créer une commande :

```json
{
  "userId": 1,
  "productId": 1,
  "quantity": 2
}
```

Pour expédier une commande :

```json
{
  "status": "shipped"
}
```

Une commande passe de `preparing` à `shipped`, puis à `delivered`. La livraison se fait automatiquement 20 secondes après l'expédition. Une commande en préparation peut aussi être annulée et son stock est alors rendu.

## Événements SSE

Le flux `/events` envoie les événements suivants :

- `order-created`
- `order-status-changed`
- `order-cancelled`
- `stock-changed`

Il peut être testé avec :

```bash
curl -N http://localhost:3000/events
```
