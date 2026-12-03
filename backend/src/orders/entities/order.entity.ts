import { Costumer } from "src/costumers/entities/costumer.entity";
import { Payment } from "src/payments/entities/payment.entity";
import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, OneToMany, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";
import { OrderItem } from "./order-item.entity";

@Entity()
export class Order {
    @PrimaryGeneratedColumn("uuid")
    orderId!: string;

    @Column()
    status!: string;

    @CreateDateColumn({ type: "timestamptz", precision: 3})
    createdAt!: Date;

    @UpdateDateColumn({ type: "timestamptz", precision: 3})
    updatedAt!: Date;

    @Index()
    @Column()
    userId!: string;

    @ManyToOne(() => Costumer, (costumer) => costumer.orders, { onDelete: "RESTRICT" })
    @JoinColumn({ name: "userId" })
    costumer!: Costumer;

    @OneToMany(() => OrderItem, (item) => item.order, {
        cascade: true,
    })
    items!: OrderItem[]

    @OneToMany(() => Payment, (payment) => payment.order)
    payments!: Payment[]
}
