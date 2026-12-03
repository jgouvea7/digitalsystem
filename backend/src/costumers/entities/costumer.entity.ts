import { Order } from "src/orders/entities/order.entity";
import { Column, CreateDateColumn, Entity, OneToMany, PrimaryGeneratedColumn } from "typeorm";

@Entity()
export class Costumer {
    @PrimaryGeneratedColumn("uuid")
    userId!: string

    @Column()
    name!: string

    @Column({ unique: true })
    email!: string;

    @Column()
    password!: string;

    @CreateDateColumn({ type: "timestamp", precision: 3})
    createdAt!: Date

    @OneToMany(() => Order, (order) => order.costumer)
    orders!: Order[];

}
