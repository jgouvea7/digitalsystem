export class CreateCostumerDto {
    name!: string;
    email!: string;
    password!: string;
    document?: string;
    documentType?: string;
    phone?: string;
}
