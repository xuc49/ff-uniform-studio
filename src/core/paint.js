// A history entry holds only the pixels touched by one gesture, within one cell.
export class Stroke {
  constructor(plane, automatic, width, frame, lock = 0) {
    this.plane = plane;
    this.auto = automatic;
    this.width = width;
    this.size = width / 6;
    this.start = (frame % 6) * this.size + Math.floor(frame / 6) * this.size * width;
    this.lock = lock;
    this.before = new Map();
  }
  index(x, y) {
    if (x < 0 || y < 0 || x >= this.size || y >= this.size) return -1;
    return this.start + y * this.width + x;
  }
  zone(i) { return this.plane[i] || this.auto[i]; }
  put(x,y,id) {
    const i = this.index(x,y);
    if (i < 0 || !this.auto[i] || this.plane[i] === id || this.zone(i) === this.lock) return;
    if (!this.before.has(i)) this.before.set(i, this.plane[i]);
    this.plane[i] = id;
  }
  line(from, to, radius, id) {
    const dx = to.x - from.x, dy = to.y - from.y;
    const steps = Math.max(1, Math.abs(dx), Math.abs(dy));
    for (let i = 0; i <= steps; i++) {
      const x = Math.round(from.x + dx*i/steps), y = Math.round(from.y + dy*i/steps);
      for (let j = -radius; j <= radius; j++) for (let k = -radius; k <= radius; k++) {
        if (j*j + k*k <= radius*radius) this.put(x+j,y+k,id);
      }
    }
  }
  fill(x, y, id, image = null, tolerance = 0) {
    const initial = this.index(x,y);
    if (initial < 0 || !this.auto[initial]) return;
    const zone = this.zone(initial);
    const queue = [[x,y]], visited = new Uint8Array(this.size*this.size);
    while (queue.length) {
      const [u,v] = queue.pop(), i = this.index(u,v);
      if (i < 0 || !this.auto[i] || visited[v*this.size+u] || this.zone(i) === this.lock) continue;
      visited[v*this.size+u] = 1;
      if (image) {
        if ([0,1,2].some(c=>Math.abs(image[4*initial+c]-image[4*i+c]) > tolerance)) continue;
      } else if (this.zone(i) !== zone) continue;
      this.put(u,v,id);
      queue.push([u-1,v],[u+1,v],[u,v-1],[u,v+1]);
    }
  }
  changes() {
    return [...this.before].map(([i,old])=>[i,old,this.plane[i]]);
  }
}

export function replay(plane, changes, redo) {
  for (const [i,old,value] of changes) plane[i] = redo ? value : old;
}
