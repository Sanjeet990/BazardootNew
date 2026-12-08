# Offers & Coupons — Promotions Architecture & Usage Guide

This document describes the Offers & Promotions module (admin section with **Offers** and **Coupons** menu items), how offers and coupons are structured, and how they are intended to be consumed during **Product CRUD** and **Orders**.

---

## 1. Overview

The Promotions section (admin dashboard → **Promotions**) currently ships two modules:

1. **Offers** (`/api/offers`) — time-boxed percentage / flat discount windows.
2. **Coupons** (`/api/coupons`) — standalone discount codes with order & targeting conditions.

Both are persisted in MongoDB (`offers`, `coupons` collections) and managed through admin CRUD screens with the standard data-table UX (paginated list, search, Add button, View / Edit / Delete, and **Invalidate** for offers).

---

## 2. Offers

### 2.1 Fields

| Field | Type | Notes |
| :--- | :--- | :--- |
| `name` | String (required, unique-ish) | Offer title. |
| `description` | String | Optional description. |
| `discountType` | `flat` \| `percent` | `flat` = discount in Rs; `percent` = discount in %. |
| `discountValue` | Number (required > 0) | Flat amount in Rs, or percentage value. |
| `startDate` | DateTime (required) | Offer start. |
| `endDate` | DateTime (required) | Offer end; must be ≥ start. |
| `scope` | `global` \| `state` \| `district` \| `seller` | Availability scope. |
| `state` | String | State name/code when `scope = state`. |
| `district` | String | District name when `scope = district`. |
| `sellerId` | ObjectId (User) | Seller owner when `scope = seller`. |
| `sellerName` | String | Denormalized seller name. |
| `isActive` | Boolean | `false` = revoked / invalidated. |

### 2.2 Offer Scope & Availability Matrix

| Creator | Roles allowed | Scope | Effective availability |
| :--- | :--- | :--- | :--- |
| Super Admin / Admin | `super_admin`, `admin` | `global` | Available to **everyone** (all sellers / all users). |
| SPM | `spm` | `state` | Available for sellers of that **state**. |
| DPM | `dpm` | `district` | Available for sellers of that **district**. |
| Seller | `seller` | `seller` | Available **only to that seller**. |

> **Seller-created offers:** sellers create offers against their own store; such offers are only applicable to their own products (planned for integration during product add / edit).

### 2.3 Offer Lifecycle

- **Create** (`POST /api/offers`): validates name, discount value (> 0) and start ≤ end datetimes.
- **Update** (`PUT /api/offers/:id`): partial updates; re-validates discount and date window.
- **Delete** (`DELETE /api/offers/:id`): removes the offer.
- **Invalidate** (row action / form action): immediately sets `isActive = false` (offer stops being applied).

### 2.4 Seller-facing Offer API

- `GET /api/offers/seller/:sellerId` → returns offers that are **active**, **date-valid**, and either `scope = global` or (`scope = seller` with `sellerId = :sellerId`).

---

## 3. Coupons

### 3.1 Fields

| Field | Type | Notes |
| :--- | :--- | :--- |
| `code` | String (required, unique, uppercased) | Coupon code. |
| `description` | String | Optional description. |
| `discountType` | `flat` \| `percent` | `flat` = Rs off; `percent` = % off. |
| `discountValue` | Number (required > 0) | Flat amount or percentage. |
| `minOrderAmount` | Number | Minimum order value to apply (default `0`). |
| `maxOrderAmount` | Number | Maximum order value to apply (default `0` = no cap). |
| `validFrom` | DateTime (required) | Coupon valid from. |
| `validTo` | DateTime (required) | Coupon valid to; must be ≥ valid from. |
| `userScope` | `all` \| `specific` | `all` = anyone holding the code; `specific` = only the referenced user. |
| `specificUserId` | ObjectId | Required when `userScope = specific`. |
| `productScope` | `all` \| `specific` | `all` = applies on all products; `specific` = targeted products / categories. |
| `productIds` | [ObjectId] | Targeted product ids when `productScope = specific`. |
| `categoryIds` | [ObjectId] | Targeted category ids when `productScope = specific`. |
| `sellerId` | ObjectId | Seller owner; `null` = admin-created coupon available for everyone. |
| `sellerName` | String | Denormalized seller name. |
| `isActive` | Boolean | `false` = deactivated. |

### 3.2 Coupon Creation Permissions

| Role | Allowed |
| :--- | :--- |
| Super Admin / Admin | ✅ Create — available for **everyone** (global coupon). |
| Sales Manager / Customer Support Manager | ✅ Create — available for **everyone** (global coupon). |
| Seller | ✅ Create — applies on **that seller's products only** (seller-scoped coupon). |

### 3.3 Seller-facing Coupon API

- `GET /api/coupons/seller/:sellerId` → returns coupons that are **active**, **date-valid**, and either `sellerId = null` (admin-created / global) or `sellerId = :sellerId` (seller-specific), applicable to the seller.

---

## 4. Planned Integration: Product CRUD

- During **product create / edit**, the seller (or admin acting for a seller) selects the applicable **offer** (`offerId`) and/or **coupon** (`code`) for the product.
- Offers are validated against:
  - validity window (`startDate` ≤ now ≤ `endDate`),
  - scope / jurisdiction (global / state / district / seller),
  - discount sanity (flat > 0 / percent > 0).
- Coupons are validated against:
  - code uniqueness / active state,
  - order window (`validFrom` ≤ now ≤ `validTo`),
  - order conditions (`minOrderAmount`, `maxOrderAmount`),
  - user scope (all / specific user),
  - product scope (all / specific products or categories).

---

## 5. Planned Integration: Orders

- At order creation, the system resolves applicable promotions for the seller (and product basket):
  - Offers: filter by scope (global / state / district / seller) + seller service area; apply the first applicable offer within validity.
  - Coupons: filter by seller applicability, date validity, order conditions, user scope, product scope; generate / validate redemption.
- Discount math: `flat` → subtract `discountValue`; `percent` → subtract `discountValue %` of the eligible item price / order total.
- Final payable = (sum of eligible items) − (applied offer/coupon discount), subject to min / max order constraints.

---

## 6. Admin UI Summary

- **Promotions → Offers**: paginated list (name, discount, validity, scope), Add Offer, row actions **View / Edit / Delete / Invalidate**, delete + invalidate confirmations via themed modals + toasts.
- **Promotions → Coupons**: paginated list (code, discount, min/max order, validity), Add Coupon, row actions **View / Edit / Delete**.

Both follow the standard Bazardoot admin data-table standards (15 items/page pagination, server-side search, themed modals, toasts, RBAC-gated menu items).
