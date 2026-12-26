import type { ColumnDeclaration } from './column-declaration';

class DeclarationStorage {
  private readonly columnByPrototype = new WeakMap<object, ColumnDeclaration[]>();

  addColumn(prototype: object, column: ColumnDeclaration): void {
    const columns = this.columnByPrototype.get(prototype);

    if (columns) {
      columns.push(column);
      return;
    }

    this.columnByPrototype.set(prototype, [column]);
  }

  getColumns(prototype: object): readonly ColumnDeclaration[] {
    return this.columnByPrototype.get(prototype) ?? [];
  }
}

export const declarationStorage = new DeclarationStorage();
