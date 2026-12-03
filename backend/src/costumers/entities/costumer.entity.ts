import { Exclude } from "class-transformer";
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

    @Exclude()
    @Column()
    password!: string;

    @Column({ nullable: true })
    document?: string;

    @Column({ nullable: true })
    documentType?: string;

    @Column({ nullable: true })
    phone?: string;

    @CreateDateColumn({ type: "timestamptz", precision: 3})
    createdAt!: Date

    @OneToMany(() => Order, (order) => order.costumer)
    orders!: Order[];

}
