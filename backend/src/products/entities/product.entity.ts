import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity()
export class Product {
    @PrimaryGeneratedColumn("uuid")
    productId!: string;

    @Column()
    name!: string;

    @Column({ type: "numeric", precision: 10, scale: 2})
    price!: string;

    @CreateDateColumn({ type: "timestamptz", precision: 3})
    createdAt!: Date;
}
