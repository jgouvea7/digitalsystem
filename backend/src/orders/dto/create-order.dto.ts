export class CreateOrderItemDto {
    productId!: string;
}

export class CreateOrderDto {
    items!: CreateOrderItemDto[];
}
