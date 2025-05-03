# Ms-Back API Documentation
server : localhost:3000
This document provides comprehensive documentation for all API endpoints in the ms-back application.

## Table of Contents

- [Overview](#overview)
- [Base URL](#base-url)
- [Authentication](#authentication)
- [Error Handling](#error-handling)
- [OHLC API](#ohlc-api)
    - [Get Available Symbols](#get-available-symbols)
    - [Get Available Intervals](#get-available-intervals)
    - [Get Candlesticks](#get-candlesticks)
    - [Get Latest Candlestick](#get-latest-candlestick)
- [Order API](#order-api)
    - [Get All Orders](#get-all-orders)
    - [Get Order by ID](#get-order-by-id)
    - [Create Order](#create-order)
    - [Update Order Price](#update-order-price)
    - [Delete Order](#delete-order)
- [Transaction API](#transaction-api)
    - [Get All Transactions](#get-all-transactions)
    - [Get Transaction by ID](#get-transaction-by-id)
    - [Create Transaction](#create-transaction)

## Overview

The ms-back API is a RESTful API that provides endpoints for managing orders, transactions, and OHLC (Open-High-Low-Close) data. The API is organized around resource types and uses standard HTTP methods for operations.

## Base URL

All API endpoints are relative to the base URL:

```
http://localhost:3000/api
```

## Authentication

Authentication is not currently implemented for this API. All endpoints are publicly accessible.

## Error Handling

The API uses standard HTTP status codes to indicate the success or failure of a request:

- 200 OK: The request was successful
- 400 Bad Request: The request was malformed or contained invalid parameters
- 404 Not Found: The requested resource was not found
- 500 Internal Server Error: An error occurred on the server

Error responses will include a JSON object with an `error` property containing a message describing the error:

```json
{
  "error": "Error message goes here"
}
```

---

## OHLC API

### Get Available Symbols

Returns a list of all available trading symbols.

**Endpoint:** `GET /ohlc/symbols`

**Response Example:**

```json
["BTC-USD", "ETH-USD", "SOL-USD", "DOGE-USD"]
```

### Get Available Intervals

Returns a list of all available time intervals for a specific symbol.

**Endpoint:** `GET /ohlc/intervals`

**Query Parameters:**

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| symbol | string | Yes | The trading symbol/instrument |

**Response Example:**

```json
["1m", "5m", "15m", "30m", "1h", "4h", "1d", "1w", "1M"]
```

### Get Candlesticks

Returns candlestick data for a specific symbol, time range, and interval.

**Endpoint:** `GET /ohlc/candlesticks`

**Query Parameters:**

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| symbol | string | Yes | The trading symbol/instrument |
| interval | string | Yes | The time interval (e.g., "1m", "5m", "1h", "1d") |
| startTime | number | Yes | The start of the time range in Unix timestamp milliseconds |
| endTime | number | Yes | The end of the time range in Unix timestamp milliseconds |

**Response Example:**

```json
[
  {
    "id": "BTC-USD-1h-1714726408179",
    "timestamp": 1714726408179,
    "interval": "1h",
    "open": 55720.58,
    "high": 55758.77,
    "low": 55648.14,
    "close": 55699.16,
    "volume": 355.76,
    "tradeCount": 84
  },
  {
    "id": "BTC-USD-1h-1714730008179",
    "timestamp": 1714730008179,
    "interval": "1h",
    "open": 55699.16,
    "high": 55705.15,
    "low": 55628.97,
    "close": 55674.90,
    "volume": 586.58,
    "tradeCount": 121
  }
]
```

### Get Latest Candlestick

Returns the latest candlestick for a specific symbol and interval.

**Endpoint:** `GET /ohlc/latest`

**Query Parameters:**

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| symbol | string | Yes | The trading symbol/instrument |
| interval | string | Yes | The time interval (e.g., "1m", "5m", "1h", "1d") |

**Response Example:**

```json
{
  "id": "BTC-USD-1h-1714730008179",
  "timestamp": 1714730008179,
  "interval": "1h",
  "open": 55699.16,
  "high": 55705.15,
  "low": 55628.97,
  "close": 55674.90,
  "volume": 586.58,
  "tradeCount": 121
}
```

---

## Order API

### Get All Orders

Returns a list of all orders, optionally filtered by type and/or status.

**Endpoint:** `GET /order/orders`

**Query Parameters:**

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| type | string | No | Filter by order type ("BUY" or "SELL") |
| status | string | No | Filter by order status ("OPEN", "FILLED", "CANCELED") |

**Response Example:**

```json
[
  {
    "id": "buy-order-123",
    "type": "BUY",
    "status": "OPEN",
    "price": 50000,
    "amount": 1.5,
    "timestamp": 1714726408179,
    "completedAmount": 0
  },
  {
    "id": "sell-order-456",
    "type": "SELL",
    "status": "OPEN",
    "price": 50500,
    "amount": 0.5,
    "timestamp": 1714726508179,
    "completedAmount": 0
  }
]
```

### Get Order by ID

Returns a specific order by its ID.

**Endpoint:** `GET /order/orders/:id`

**URL Parameters:**

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| id | string | Yes | The order ID |

**Response Example:**

```json
{
  "id": "buy-order-123",
  "type": "BUY",
  "status": "OPEN",
  "price": 50000,
  "amount": 1.5,
  "timestamp": 1714726408179,
  "completedAmount": 0
}
```

### Create Order

Creates a new order.

**Endpoint:** `POST /order/orders`

**Request Body:**

```json
{
  "type": "BUY",
  "price": 50000,
  "amount": 1.5
}
```

**Response Example:**

```json
{
  "id": "buy-order-789",
  "type": "BUY",
  "status": "OPEN",
  "price": 50000,
  "amount": 1.5,
  "timestamp": 1714726608179,
  "completedAmount": 0
}
```

### Update Order Price

Updates the price of an existing order.

**Endpoint:** `PATCH /order/orders/:id/price`

**URL Parameters:**

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| id | string | Yes | The order ID |

**Request Body:**

```json
{
  "price": 50100
}
```

**Response Example:**

```json
{
  "id": "buy-order-123",
  "type": "BUY",
  "status": "OPEN",
  "price": 50100,
  "amount": 1.5,
  "timestamp": 1714726408179,
  "completedAmount": 0
}
```

### Delete Order

Cancels/deletes an existing order.

**Endpoint:** `DELETE /order/orders/:id`

**URL Parameters:**

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| id | string | Yes | The order ID |

**Response Example:**

```json
{
  "id": "buy-order-123",
  "type": "BUY",
  "status": "CANCELED",
  "price": 50100,
  "amount": 1.5,
  "timestamp": 1714726408179,
  "completedAmount": 0
}
```

---

## Transaction API

### Get All Transactions

Returns a list of all transactions.

**Endpoint:** `GET /order/transactions`

**Response Example:**

```json
[
  {
    "id": "transaction-123",
    "buyOrderId": "buy-order-123",
    "sellOrderId": "sell-order-456",
    "executedPrice": 50250,
    "executedAmount": 0.5,
    "timestamp": 1714727408179,
    "fees": 5.025,
    "completed": true
  },
  {
    "id": "transaction-456",
    "buyOrderId": "buy-order-789",
    "sellOrderId": "sell-order-101",
    "executedPrice": 50100,
    "executedAmount": 1.0,
    "timestamp": 1714727508179,
    "fees": 5.01,
    "completed": true
  }
]
```

### Get Transaction by ID

Returns a specific transaction by its ID.

**Endpoint:** `GET /order/transactions/:id`

**URL Parameters:**

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| id | string | Yes | The transaction ID |

**Response Example:**

```json
{
  "id": "transaction-123",
  "buyOrderId": "buy-order-123",
  "sellOrderId": "sell-order-456",
  "executedPrice": 50250,
  "executedAmount": 0.5,
  "timestamp": 1714727408179,
  "fees": 5.025,
  "completed": true
}
```

### Create Transaction

Creates a new transaction between a buy order and a sell order.

**Endpoint:** `POST /order/transactions`

**Request Body:**

```json
{
  "buyOrderId": "buy-order-123",
  "sellOrderId": "sell-order-456",
  "executedPrice": 50250,
  "executedAmount": 0.5,
  "fees": 5.025
}
```

**Response Example:**

```json
{
  "id": "transaction-123",
  "buyOrderId": "buy-order-123",
  "sellOrderId": "sell-order-456",
  "executedPrice": 50250,
  "executedAmount": 0.5,
  "timestamp": 1714727408179,
  "fees": 5.025,
  "completed": true
}
```

## Environment Variables

The API server supports the following environment variables:

| Variable | Description | Default |
|----------|-------------|---------|
| `PORT` | The port the server listens on | `3000` |
| `USE_MOCK_DATA` | Whether to use mock data implementations | `false` |

To start the server with mock data, you can use:

```bash
USE_MOCK_DATA=true npm run dev
```