import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from "typeorm";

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

}
