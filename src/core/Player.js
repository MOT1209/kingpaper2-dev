export class Player {
  constructor(id, name, color, skin) {
    this.id = id;
    this.name = name;
    this.color = color;
    this.skin = skin;
    this.x = 0;
    this.y = 0;
    this.angle = 0;
    this.targetAngle = 0;
    this.alive = true;
    this.area = 0;
    this.kills = 0;
    this.trailCells = [];
    this.trailPoints = [];
    this.bbox = { x0: 0, y0: 0, x1: 0, y1: 0 };
    this.lastCell = -1;
    this.isBot = false;
  }
}
