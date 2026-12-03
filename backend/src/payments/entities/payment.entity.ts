import { Order } from "src/orders/entities/order.entity";
import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";

@Entity()
export class Payment {
    @PrimaryGeneratedColumn("uuid")
    paymentId!: string;

    @Column({ unique: true, nullable: true })
    tradeNo?: string;

    @Column({ unique: true })
    outTradeNo!: string;

    @Index()
    @Column()
    orderId!: string;

    @ManyToOne(() => Order, (order) => order.payments, { onDelete: "RESTRICT" })
    @JoinColumn({ name: "orderId" })
    order!: Order;

    @Column({ default: 1 })
    attempt!: number;

    @Column({ type: "numeric", precision: 10, scale: 2})
    amount!: string;

    @Column()
    method!: string;

    @Index()
    @Column()
    status!: string;

    @Column({ type: "text", nullable: true })
    qrCode?: string;

    @Column({ type: "text", nullable: true })
    qrCodeUrl?: string;

    @Column({ type: "text", nullable: true })
    qrCodeImg?: string;

    @Column({ type: "text", nullable: true })
    payUrl?: string;

    @Column({ type: "jsonb", nullable: true })
    gatewayResponse?: Record<string, unknown>;

    @Column({ type: "jsonb", nullable: true })
    notificationRaw?: Record<string, unknown>;

    @Column({ type: "timestamptz", precision: 3, nullable: true })
    paidAt?: Date;

    @CreateDateColumn({ type: "timestamptz", precision: 3})
    createdAt!: Date;

    @UpdateDateColumn({ type: "timestamptz", precision: 3})
    updatedAt!: Date;
}
