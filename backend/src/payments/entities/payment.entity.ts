import { Order } from "src/orders/entities/order.entity";
import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from "typeorm";

@Entity()
export class Payment {
    @PrimaryGeneratedColumn("uuid")
    paymentId!: string;

    @Column({ unique: true })
    tradeNo!: string;

    @Column({ unique: true })
    outTradeNo!: string;

    @Column()
    orderId!: string;

    @ManyToOne(() => Order, (order) => order.payments, { onDelete: "CASCADE" })
    @JoinColumn({ name: "orderId" })
    order!: Order;

    @Column({ type: "numeric", precision: 10, scale: 2})
    amount!: string;

    @Column()
    method!: string;

    @Column()
    status!: string;

    @Column({ type: "text", nullable: true })
    qrCode?: string;

    @Column({ nullable: true })
    qrCodeUrl?: string;

    @Column({ type: "text", nullable: true })
    qrCodeImg?: string;

    @Column({ nullable: true })
    payUrl?: string;

    @CreateDateColumn({ type: "timestamp", precision: 3})
    createdAt!: Date;
}
