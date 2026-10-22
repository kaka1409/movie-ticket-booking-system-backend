export interface TicketPage<T> {
  items: T[];
  pagination: {
    total: number;
    totalPages: number;
    page: number;
    limit: number;
    hasNextPage: boolean;
  };
}
