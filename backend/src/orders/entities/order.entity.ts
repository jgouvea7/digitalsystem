import { Costumer } from "src/costumers/entities/costumer.entity";
import { Payment } from "src/payments/entities/payment.entity";
import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, OneToMany, PrimaryGeneratedColumn } from "typeorm";
import { OrderItem } from "./order-item.entity";

@Entity()
export class Order {
    @PrimaryGeneratedColumn("uuid")
    orderId!: string;

    @Column()
    status!: string;

    @CreateDateColumn({ type: "timestamp", precision: 3})
    createdAt!: Date;

    @Column()
    userId!: string;

    @ManyToOne(() => Costumer, (costumer) => costumer.orders, { onDelete: "CASCADE" })
    @JoinColumn({ name: "userId" })
    costumer!: Costumer;

    @OneToMany(() => OrderItem, (item) => item.order, {
        cascade: true,
    })
    items!: OrderItem[]

    @OneToMany(() => Payment, (payment) => payment.order)
    payments!: Payment[]
}
