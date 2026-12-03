export class CreateOrderItemDto {
    productId!: string;
}

export class CreateOrderDto {
    userId!: string;
    status?: string;
    items!: CreateOrderItemDto[];
}
