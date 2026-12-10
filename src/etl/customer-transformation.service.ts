
import type { Customer } from "../domain/customer.js";
import type { TargetCustomerDto } from "./dto/target-customer.dto.js";

export function transformCustomer(
  customer: Customer
): TargetCustomerDto {
  return {
    sourceCustomerId: customer.customerId,
    customerName: `${customer.firstName.trim()} ${customer.lastName.trim()}`,
    contactEmail: customer.email.trim(),
    billingAddress: customer.address.trim()
  };
}
