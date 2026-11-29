/**
 * Disjoint-set (Union-Find) data structure with path halving and deterministic
 * lower-index root ordering (matching `engine/src/doc.cpp`).
 */
export class UnionFind {
  private readonly parent: Int32Array;

  constructor(size: number) {
    this.parent = new Int32Array(size);
    for (let i = 0; i < size; i++) {
      this.parent[i] = i;
    }
  }

  find(x: number): number {
    let curr = x;
    while (curr >= 0 && curr < this.parent.length) {
      const p = this.parent[curr] ?? curr;
      if (p === curr) break;
      const gp = this.parent[p] ?? p;
      this.parent[curr] = gp;
      curr = p;
    }
    return curr;
  }

  unite(a: number, b: number): void {
    const ra = this.find(a);
    const rb = this.find(b);
    if (ra !== rb) {
      if (ra < rb) {
        this.parent[rb] = ra;
      } else {
        this.parent[ra] = rb;
      }
    }
  }
}
