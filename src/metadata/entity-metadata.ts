export interface EntityClass {
  readonly name: string;
  readonly prototype: object;
}

export interface EntityOptions {
  readonly name?: string;
}
