import { describe, expect, it } from "vitest";

import { OrderStatus } from "../../../src/domain/order-status.js";
import { canTransitionOrderStatus, isOrderIncludedInFinancialAggregates, isOrderEligibleForArchiving } from "../../../src/domain/order-status-rules.js";

describe("Order status transition rules", () => {
  it("should allow NEW to PROCESSING", () => {
    expect(
      canTransitionOrderStatus(OrderStatus.NEW, OrderStatus.PROCESSING)
    ).toBe(true);
  });

  it("should allow NEW to CANCELLED", () => {
    expect(
      canTransitionOrderStatus(OrderStatus.NEW, OrderStatus.CANCELLED)
    ).toBe(true);
  });

  it("should allow PROCESSING to SHIPPED", () => {
    expect(
      canTransitionOrderStatus(OrderStatus.PROCESSING, OrderStatus.SHIPPED)
    ).toBe(true);
  });

  it("should allow PROCESSING to CANCELLED", () => {
    expect(
      canTransitionOrderStatus(OrderStatus.PROCESSING, OrderStatus.CANCELLED)
    ).toBe(true);
  });

  it("should reject SHIPPED to PROCESSING", () => {
    expect(
      canTransitionOrderStatus(OrderStatus.SHIPPED, OrderStatus.PROCESSING)
    ).toBe(false);
  });

  it("should reject CANCELLED to NEW", () => {
    expect(
      canTransitionOrderStatus(OrderStatus.CANCELLED, OrderStatus.NEW)
    ).toBe(false);
  });

  it("should reject NEW to SHIPPED", () => {
    expect(
      canTransitionOrderStatus(OrderStatus.NEW, OrderStatus.SHIPPED)
    ).toBe(false);
  });

  it("should reject transition from SHIPPED to itself", () => {
    expect(
      canTransitionOrderStatus(OrderStatus.SHIPPED, OrderStatus.SHIPPED)
    ).toBe(false);
  });

});

describe("Financial aggregate inclusion rules", () => {
  it("should include SHIPPED orders", () => {
    expect(
      isOrderIncludedInFinancialAggregates(OrderStatus.SHIPPED)
    ).toBe(true);
  });

  it("should exclude NEW orders", () => {
    expect(
      isOrderIncludedInFinancialAggregates(OrderStatus.NEW)
    ).toBe(false);
  });

  it("should exclude PROCESSING orders", () => {
    expect(
      isOrderIncludedInFinancialAggregates(OrderStatus.PROCESSING)
    ).toBe(false);
  });

  it("should exclude CANCELLED orders", () => {
    expect(
      isOrderIncludedInFinancialAggregates(OrderStatus.CANCELLED)
    ).toBe(false);
  });
});

describe("Order archiving eligibility rules", () => {
  it("should allow archiving SHIPPED orders", () => {
    expect(
      isOrderEligibleForArchiving(OrderStatus.SHIPPED)
    ).toBe(true);
  });

  it("should allow archiving CANCELLED orders", () => {
    expect(
      isOrderEligibleForArchiving(OrderStatus.CANCELLED)
    ).toBe(true);
  });

  it("should reject archiving NEW orders", () => {
    expect(
      isOrderEligibleForArchiving(OrderStatus.NEW)
    ).toBe(false);
  });

  it("should reject archiving PROCESSING orders", () => {
    expect(
      isOrderEligibleForArchiving(OrderStatus.PROCESSING)
    ).toBe(false);
  });
});