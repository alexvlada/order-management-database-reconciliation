
export interface Customer {
  customerId: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  address: string;
  createdAt: Date;
}
