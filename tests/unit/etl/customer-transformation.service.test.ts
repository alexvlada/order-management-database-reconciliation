
import { describe, expect, it } from "vitest";

import type { Customer } from "../../../src/domain/customer.js";
import { transformCustomer } from "../../../src/etl/customer-transformation.service.js";

describe("transformCustomer", () => {
  const customer: Customer = {
    customerId: "501",
    firstName: "John",
    lastName: "Smith",
    email: "john.smith@example.com",
    phone: "+381601234567",
    address: "Belgrade, Serbia",
    createdAt: new Date("2026-11-03T10:00:00Z")
  };

  it("should map source customer fields to target DTO", () => {
    const result = transformCustomer(customer);

    expect(result).toEqual({
      sourceCustomerId: "501",
      customerName: "John Smith",
      contactEmail: "john.smith@example.com",
      billingAddress: "Belgrade, Serbia"
    });
  });

  it("should trim whitespace from text fields", () => {
    const customerWithWhitespace: Customer = {
      ...customer,
      firstName: " John ",
      lastName: " Smith ",
      email: " john.smith@example.com ",
      address: " Belgrade, Serbia "
    };

    const result = transformCustomer(customerWithWhitespace);

    expect(result).toEqual({
      sourceCustomerId: "501",
      customerName: "John Smith",
      contactEmail: "john.smith@example.com",
      billingAddress: "Belgrade, Serbia"
    });
  });

  it("should not modify the original source customer", () => {
    const originalCustomer = { ...customer };

    transformCustomer(customer);

    expect(customer).toEqual(originalCustomer);
  });
});
