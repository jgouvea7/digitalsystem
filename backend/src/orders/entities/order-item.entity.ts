import { Product } from "src/products/entities/product.entity";
import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import { Order } from "./order.entity";

@Entity()
export class OrderItem {
    @PrimaryGeneratedColumn("uuid")
    orderItemId!: string;

    @Column()
    orderId!: string;

    @ManyToOne(() => Order, (order) => order.items, { onDelete: "CASCADE" })
    @JoinColumn({ name: "orderId" })
    order!: Order;

    @Column()
    productId!: string;

    @ManyToOne(() => Product, { eager: true, onDelete: "RESTRICT" })
    @JoinColumn({ name: "productId" })
    product!: Product;

}
