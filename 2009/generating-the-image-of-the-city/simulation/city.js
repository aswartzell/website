/*
 * Generating the Image of the City (2009): the nine Processing sketches, ported to JavaScript.
 *
 * The originals ran as Java applets (their source is in processing-source.zip). Each sketch shares one engine:
 * agents ("cells") that steer by separation and cohesion, a world that grows cells, scouts, paths,
 * nodes and landmarks, and a few rules for division and death. The sketches differ only in which
 * populations react to each other and in how scouts lay paths. The run functions below follow the
 * originals' kWorld.run() line for line; a spatial grid replaces their all-pairs neighbour search.
 *
 * Usage: CitySim.create(canvas, { variant: 'utopia', onCount: n => ... })
 */
(function () {
  'use strict';

  var W = 800, H = 600;      // the applets' stage; the view is centred on it
  var B = 25;                // spatial grid bucket size
  var HT = 1000;             // steering threshold used by cohesion
  var OFF = 4096, SPAN = 8192;

  function rnd(a, b) { return a + Math.random() * (b - a); }
  function bucketKey(x, y) {
    if (!(x === x && y === y)) return -1;   // NaN guard
    return (Math.floor(x / B) + OFF) * SPAN + (Math.floor(y / B) + OFF);
  }

  /* ---------- populations with a spatial grid ---------- */

  function Pop() { this.list = []; this.grid = new Map(); }
  Pop.prototype.add = function (c) {
    c.pop = this;
    c.key = bucketKey(c.x, c.y);
    var b = this.grid.get(c.key);
    if (!b) this.grid.set(c.key, b = []);
    b.push(c);
    this.list.push(c);
  };
  Pop.prototype.move = function (c) {
    var k = bucketKey(c.x, c.y);
    if (k === c.key) return;
    var b = this.grid.get(c.key);
    var i = b.indexOf(c);
    b[i] = b[b.length - 1]; b.pop();
    if (!b.length) this.grid.delete(c.key);
    c.key = k;
    var nb = this.grid.get(k);
    if (!nb) this.grid.set(k, nb = []);
    nb.push(c);
  };
  // Calls fn(other, dx, dy, d2) for every member within r of (x, y), stopping when fn returns true.
  Pop.prototype.near = function (x, y, r, fn) {
    var x0 = Math.floor((x - r) / B), x1 = Math.floor((x + r) / B);
    var y0 = Math.floor((y - r) / B), y1 = Math.floor((y + r) / B);
    var r2 = r * r, grid = this.grid;
    for (var i = x0; i <= x1; i++) {
      for (var j = y0; j <= y1; j++) {
        var b = grid.get((i + OFF) * SPAN + (j + OFF));
        if (!b) continue;
        for (var k = 0; k < b.length; k++) {
          var o = b[k], dx = x - o.x, dy = y - o.y, d2 = dx * dx + dy * dy;
          if (d2 < r2 && fn(o, dx, dy, d2)) return;
        }
      }
    }
  };

  /* ---------- the agent (Cell.pde) ---------- */

  function Cell(x, y, ax, ay, maxVel, maxForce, rv, type) {
    this.x = x; this.y = y;
    this.ax = ax; this.ay = ay;
    this.vx = 0; this.vy = 0;
    this.maxVel = maxVel; this.maxForce = maxForce;
    this.rv = rv; this.type = type;
    this.alive = true;       // cellDiv < maxDiv in the original
    this.age = 0;
    this.drawColor = 0;
    this.g = 0;
  }
  Cell.prototype.step = function () {
    var vx = this.ax, vy = this.ay, l = Math.sqrt(vx * vx + vy * vy);
    if (l > this.maxVel) { vx = vx / l * this.maxVel; vy = vy / l * this.maxVel; }
    this.vx = vx; this.vy = vy;
    this.x += vx; this.y += vy;
    this.ax = 0; this.ay = 0;
    this.age++;
    this.pop.move(this);
  };
  Cell.prototype.kill = function () { this.alive = false; this.drawColor = 255; };

  // Members of pop closer than thr (the cell itself counts when it is in pop). Stops past cap.
  Cell.prototype.count = function (pop, thr, cap) {
    if (cap === undefined) cap = Infinity;
    var x = this.x, y = this.y, r2 = thr * thr, grid = pop.grid, n = 0;
    var x0 = Math.floor((x - thr) / B), x1 = Math.floor((x + thr) / B);
    var y0 = Math.floor((y - thr) / B), y1 = Math.floor((y + thr) / B);
    for (var i = x0; i <= x1; i++) {
      for (var j = y0; j <= y1; j++) {
        var b = grid.get((i + OFF) * SPAN + (j + OFF));
        if (b === undefined) continue;
        for (var k = 0, m = b.length; k < m; k++) {
          var o = b[k], dx = x - o.x, dy = y - o.y;
          if (dx * dx + dy * dy < r2 && ++n > cap) return n;
        }
      }
    }
    return n;
  };
  Cell.prototype.lastManStanding = function (pop, thr) {
    var none = true;
    pop.near(this.x, this.y, thr, function (o, dx, dy, d2) { if (d2 > 0) { none = false; return true; } });
    return none;
  };
  Cell.prototype.firstManDown = function (pop, thr) {
    var none = true;
    pop.near(this.x, this.y, thr, function (o, dx, dy, d2) {
      if (d2 > 0 && !o.alive) { none = false; return true; }
    });
    return none;
  };
  // steer(): a force toward (tx, ty), limited to maxForce
  Cell.prototype.steer = function (tx, ty, thr) {
    tx -= this.x; ty -= this.y;
    var d = Math.sqrt(tx * tx + ty * ty);
    if (d > 0 && d < thr) {
      tx = tx / d * this.maxVel - this.vx;
      ty = ty / d * this.maxVel - this.vy;
      var l = Math.sqrt(tx * tx + ty * ty);
      if (l > this.maxForce) { tx = tx / l * this.maxForce; ty = ty / l * this.maxForce; }
      return [tx, ty];
    }
    return [0, 0];
  };
  // updatePop(): separation within rangeOfVision, cohesion within rangeOfVision squared
  Cell.prototype.update = function (pop, sepScale, cohScale) {
    if (!sepScale && !cohScale) return;
    var rs2 = this.rv * this.rv, rc = rs2, rc2 = rc * rc, r = Math.max(this.rv, rc);
    var x = this.x, y = this.y, grid = pop.grid;
    var sx = 0, sy = 0, sn = 0, cx = 0, cy = 0, cn = 0;
    var x0 = Math.floor((x - r) / B), x1 = Math.floor((x + r) / B);
    var y0 = Math.floor((y - r) / B), y1 = Math.floor((y + r) / B);
    for (var i = x0; i <= x1; i++) {
      for (var j = y0; j <= y1; j++) {
        var b = grid.get((i + OFF) * SPAN + (j + OFF));
        if (b === undefined) continue;
        for (var k = 0, n = b.length; k < n; k++) {
          var o = b[k], dx = x - o.x, dy = y - o.y, d2 = dx * dx + dy * dy;
          if (d2 <= 0) continue;
          if (d2 < rc2) { cx += o.x; cy += o.y; cn++; }
          if (d2 < rs2) { var d = Math.sqrt(d2); sx += dx / d; sy += dy / d; sn++; }
        }
      }
    }
    if (sn) { sx /= sn; sy /= sn; }
    this.ax += sx * sepScale; this.ay += sy * sepScale;
    if (cn) {
      // steer() toward the centre of the neighbours
      var tx = cx / cn - x, ty = cy / cn - y, dd = Math.sqrt(tx * tx + ty * ty);
      if (dd > 0 && dd < HT) {
        tx = tx / dd * this.maxVel - this.vx;
        ty = ty / dd * this.maxVel - this.vy;
        var l = Math.sqrt(tx * tx + ty * ty);
        if (l > this.maxForce) { tx = tx / l * this.maxForce; ty = ty / l * this.maxForce; }
        this.ax += tx * cohScale; this.ay += ty * cohScale;
      }
    }
  };
  Cell.prototype.seek = function (tx, ty, thr) {
    var f = this.steer(tx, ty, thr);
    this.ax += f[0] * 50; this.ay += f[1] * 50;
  };
  // closest(): kept as written, including its quirks (the angle is taken between the other
  // agent's position vector and this agent's velocity, and the distance is never updated).
  Cell.prototype.closest = function (list, angle) {
    var px = this.x, py = this.y, vl = Math.sqrt(this.vx * this.vx + this.vy * this.vy);
    for (var i = 0; i < list.length; i++) {
      var o = list[i], dx = this.x - o.x, dy = this.y - o.y;
      var d = Math.sqrt(dx * dx + dy * dy);
      var ol = Math.sqrt(o.x * o.x + o.y * o.y);
      var cos = (o.x * this.vx + o.y * this.vy) / (ol * vl);
      var a = Math.acos(Math.max(-1, Math.min(1, cos)));
      if (d > 0 && d < 999999 && a < angle) { px = o.x; py = o.y; }
    }
    return [px, py];
  };

  /* ---------- the world (kWorld.pde) ---------- */

  function World(v) {
    this.v = v;
    this.cells = new Pop(); this.paths = new Pop(); this.nodes = new Pop();
    this.scouts = new Pop(); this.landmarks = new Pop();
    this.maxDensity = v.maxDensity || 200;
    this.denseRange = v.denseRange || 100;
    this.mx = 0; this.my = 0;   // last pointer position, as Processing's mouseX/mouseY
  }
  World.prototype.cell = function (pop, x, y, ax, ay, maxVel, maxForce, rv, type) {
    var c = new Cell(x, y, ax, ay, maxVel, maxForce, rv, type);
    c.g = type * (this.v.green || 10);
    this[pop].add(c);
    return c;
  };
  World.prototype.wander = function (pop, x, y, maxVel, maxForce, rv, type) {
    return this.cell(pop, x, y, rnd(-.1, .1), rnd(-.1, .1), maxVel, maxForce, rv, type);
  };
  World.prototype.intersection = function (x, y, n) {
    for (var j = 0; j < n; j++) this.wander('scouts', x, y, 1, .01, 5, 0);
  };
  World.prototype.scoutDir = function (x, y, dirs) {
    for (var i = 0; i < dirs.length; i++) this.cell('scouts', x, y, dirs[i][0], dirs[i][1], 1, .01, 5, 0);
  };

  /* Loop bodies the sketches share. "each" walks a list by index so that agents added during the
     walk are reached in the same frame, as Java's ArrayList loop did. */
  function each(pop, fn) { var l = pop.list; for (var i = 0; i < l.length; i++) fn(l[i]); }

  function nodeRule(w, c, lmRv) {
    if (c.count(w.nodes, c.rv, 25) > 25 && c.count(w.landmarks, c.rv, 0) === 0)
      w.wander('landmarks', c.x, c.y, 5, .01, lmRv || c.rv, 0);
  }
  function pathRule(w, c) {
    if (!c.alive) return;
    if (c.count(w.cells, c.rv, 0) === 0) w.wander('cells', c.x, c.y, 5, .01, c.rv, Math.floor(rnd(1, 25)));
    if (c.count(w.cells, w.denseRange, w.maxDensity) > w.maxDensity) c.kill();
  }
  function divide(w, c) {   // a cell alone in its range of vision divides
    if (c.count(w.cells, c.rv, 1) === 1) w.wander('cells', c.x, c.y, c.maxVel, c.maxForce, c.rv, c.type);
  }
  function crowded(w, c) { return c.count(w.cells, w.denseRange, w.maxDensity) > w.maxDensity; }
  function scoutAlone(w, c) { return c.count(w.scouts, w.denseRange, 1) === 1 && c.age > 50; }
  function scoutOnPaths(w, c) { return c.count(w.paths, c.rv * 3, c.rv * 2) > c.rv * 2 && c.age > 50; }
  function landmarks(w) {
    each(w.landmarks, function (c) { c.update(w.landmarks, 1, 100); c.update(w.paths, 1, 1); c.step(); });
  }
  function seedCell(w, x, y, maxVel, type) { w.wander('cells', x, y, maxVel, .01, 5, type || 0); }

  var N = [[1, 0], [0, 1], [-1, 0], [0, -1]];

  /* ---------- the nine sketches ---------- */

  var V = {};

  V.districts = {
    title: 'Districts + Edges', unit: 'cells', maxDensity: 100, denseRange: 50, green: 50,
    order: ['paths', 'nodes', 'scouts', 'cells', 'landmarks'],
    setup: function (w) { seedCell(w, 400, 300, 5, 0); },
    press: function (w, x, y) { seedCell(w, x, y, 5, Math.floor(rnd(1, 5))); },
    run: function (w) {
      each(w.nodes, function (c) { nodeRule(w, c); c.update(w.nodes, 2, 1); c.step(); });
      each(w.cells, function (c) {
        c.update(w.cells, 1, 5); c.update(w.paths, 1, 1); c.update(w.landmarks, 1, 1);
        c.step();
        if (c.alive) { divide(w, c); if (crowded(w, c)) c.kill(); }
      });
      landmarks(w);
    },
    count: function (w) { return w.cells.list.length; },
    style: 'districts'
  };

  V.nodes = {
    title: 'Nodes + Landmarks', unit: 'nodes', hint: 'Drag to draw nodes',
    order: ['paths', 'nodes', 'scouts', 'cells', 'landmarks'],
    setup: function () {},
    drag: function (w, x, y) { w.wander('nodes', x, y, 1, 1, 5, 0); },
    run: function (w) {
      each(w.nodes, function (c) { nodeRule(w, c, c.rv * 2); c.update(w.nodes, 2, 1); c.step(); });
      landmarks(w);
    },
    count: function (w) { return w.nodes.list.length; },
    style: 'nodes'
  };

  V.paths = {
    title: 'Paths', unit: 'paths',
    order: ['paths', 'nodes', 'scouts', 'cells', 'landmarks'],
    setup: function (w) { w.intersection(400, 300, 4); },
    press: function (w, x, y) { w.intersection(x, y, 4); },
    run: function (w) {
      each(w.scouts, function (c) {
        if (!c.alive) return;
        if (c.age % 4 === 0) w.wander('paths', c.x, c.y, 1, 1, c.rv, 0);
        c.update(w.paths, 1, 1);
        c.step();
        if (scoutAlone(w, c)) { c.kill(); w.intersection(c.x, c.y, 3); }
        if (scoutOnPaths(w, c)) c.kill();
      });
    },
    count: function (w) { return w.paths.list.length; },
    style: 'paths'
  };

  V.star = {
    title: 'The Star + The Satellite', unit: 'cells', maxDensity: 300,
    order: ['paths', 'nodes', 'scouts', 'cells', 'landmarks'],
    setup: function (w) { w.intersection(400, 300, 8); },
    press: function (w, x, y) { w.intersection(x, y, 8); },
    run: function (w) {
      each(w.paths, function (c) { pathRule(w, c); });
      each(w.nodes, function (c) { nodeRule(w, c); c.update(w.nodes, 2, 1); c.step(); });
      each(w.scouts, function (c) {
        if (!c.alive) return;
        if (c.age % 4 === 0) w.wander('nodes', c.x, c.y, 1, 1, c.rv, 0);
        else if (c.age % 4 === 2) w.wander('paths', c.x, c.y, 1, 1, c.rv, 0);
        c.update(w.paths, 1, 1); c.update(w.nodes, 1, 1);
        c.step();
        if (scoutOnPaths(w, c)) c.kill();
      });
      each(w.cells, function (c) {
        c.update(w.cells, 1, 5); c.update(w.paths, 1, 1); c.update(w.landmarks, 1, 1);
        c.step();
        if (c.alive) {
          divide(w, c);
          if (crowded(w, c) || (c.lastManStanding(w.paths, w.denseRange) && w.paths.list.length > 50)) c.kill();
        }
      });
      landmarks(w);
    }
  };

  function axisRun(w, branch, cellKill) {   // the Linear and Grid cities
    each(w.nodes, function (c) { nodeRule(w, c); c.update(w.nodes, 2, 1); c.step(); });
    each(w.paths, function (c) { pathRule(w, c); });
    each(w.scouts, function (c) {
      if (!c.alive) return;
      if (c.age % 2 === 1) w.wander('nodes', c.x, c.y, 1, 1, c.rv, 0);
      else if (c.age % 4 === 2) w.wander('paths', c.x, c.y, 1, 1, c.rv, 0);
      c.step();
      c.ax = c.vx; c.ay = c.vy;   // scouts keep their heading
      if (branch && scoutAlone(w, c)) { c.kill(); branch(w, c); }
      if (scoutOnPaths(w, c)) c.kill();
    });
    each(w.cells, function (c) {
      c.update(w.cells, 1, 5); c.update(w.paths, 1, 1); c.update(w.nodes, .5, .5); c.update(w.landmarks, 1, 1);
      c.step();
      if (c.alive) { divide(w, c); if (cellKill(c)) c.kill(); }
    });
    landmarks(w);
  }

  V.linear = {
    title: 'The Linear City', unit: 'cells', maxDensity: 500,
    order: ['nodes', 'paths', 'scouts', 'cells', 'landmarks'],
    setup: function (w) { w.scoutDir(400, 300, [N[0], N[2]]); w.scouts.list.forEach(function (c) { c.maxVel = 100; }); },
    press: function (w, x, y) { seedCell(w, x, y, 100); },
    run: function (w) {
      axisRun(w, null, function (c) {
        return crowded(w, c) || c.count(w.paths, w.denseRange * 2, 0) === 0;
      });
    }
  };

  V.grid = {
    title: 'The Grid City', unit: 'cells', maxDensity: 300,
    order: ['nodes', 'paths', 'scouts', 'cells', 'landmarks'],
    setup: function (w) { w.scoutDir(400, 300, N); w.scouts.list.forEach(function (c) { c.maxVel = 100; }); },
    press: function (w, x, y) { seedCell(w, x, y, 100); },
    run: function (w) {
      axisRun(w, function (w, c) {
        // carry on in the same direction and branch both ways at right angles
        var vx = c.vx, vy = c.vy;
        if (vx > 0) w.scoutDir(c.x, c.y, [N[0], N[1], N[3]]);
        else if (vy > 0) w.scoutDir(c.x, c.y, [N[1], N[2], N[0]]);
        else if (vx < 0) w.scoutDir(c.x, c.y, [N[2], N[1], N[3]]);
        else if (vy < 0) w.scoutDir(c.x, c.y, [N[3], N[2], N[0]]);
      }, function (c) { return crowded(w, c); });
    }
  };

  function organicRun(w, opts) {   // the Baroque Network, the Lacework and the Emergent Utopia
    var nodes = function () {
      each(w.nodes, function (c) {
        nodeRule(w, c);
        c.update(w.nodes, 2, 1);
        if (opts.mixed) { c.update(w.cells, .5, .5); c.update(w.paths, .5, .5); c.update(w.landmarks, .5, .5); }
        c.step();
      });
    };
    var paths = function () {
      each(w.paths, function (c) {
        pathRule(w, c);
        if (opts.mixed) {
          c.update(w.cells, .5, .5); c.update(w.paths, 1, 1); c.update(w.landmarks, .5, .5); c.update(w.nodes, .5, .5);
          c.step();
        }
      });
    };
    if (opts.pathsFirst) { paths(); nodes(); } else { nodes(); paths(); }
    each(w.scouts, function (c) {
      if (!c.alive) return;
      if (c.age % 4 === 0) w.wander('nodes', c.x, c.y, 1, 1, c.rv, 0);
      else if (c.age % 4 === 2) w.wander('paths', c.x, c.y, 1, 1, c.rv, 0);
      c.update(w.paths, 1, 1);
      if (opts.mixed) { c.update(w.cells, .5, .5); c.update(w.nodes, .5, .5); c.update(w.landmarks, .5, .5); }
      if (opts.lace) {
        c.update(w.cells, .1, .1);
        c.seek(w.mx, w.my, w.denseRange);
        if (c.age > 50) { var t = c.closest(w.scouts.list, Math.PI / 8); c.seek(t[0], t[1], 999999); }
      }
      c.step();
      if (scoutAlone(w, c)) { c.kill(); w.intersection(c.x, c.y, 3); }
      if (scoutOnPaths(w, c)) c.kill();
    });
    each(w.cells, function (c) {
      c.update(w.cells, 1, 5); c.update(w.paths, 1, 1);
      if (opts.cellsSeeNodes) c.update(w.nodes, 1, 1);
      c.update(w.landmarks, 1, 1);
      c.step();
      if (c.alive) {
        divide(w, c);
        if (crowded(w, c)) {
          if (c.firstManDown(w.cells, w.denseRange) ||
              (c.lastManStanding(w.paths, w.denseRange) && w.paths.list.length > 50))
            w.intersection(c.x, c.y, 4);
          c.kill();
        }
      }
    });
    landmarks(w);
  }

  function organic(title, maxDensity, opts, order) {
    return {
      title: title, unit: 'cells', maxDensity: maxDensity, order: order,
      setup: function (w) { seedCell(w, 400, 300, 100); },
      press: function (w, x, y) { seedCell(w, x, y, 100); },
      run: function (w) { organicRun(w, opts); }
    };
  }
  var NPS = ['nodes', 'paths', 'scouts', 'cells', 'landmarks'];
  var PNS = ['paths', 'nodes', 'scouts', 'cells', 'landmarks'];
  V.baroque = organic('The Baroque Network', 300, { cellsSeeNodes: true }, NPS);
  V.lacework = organic('The Lacework', 200, { pathsFirst: true, lace: true }, PNS);
  V.utopia = organic('An Emergent Utopia', 200, { mixed: true, cellsSeeNodes: true }, NPS);

  /* ---------- the worker side: runs the simulation and sends snapshots ---------- */

  var POPS = ['paths', 'nodes', 'scouts', 'cells', 'landmarks'];

  function snapshot(w, v, extra) {
    var msg = { pops: {}, count: v.count ? v.count(w) : w.cells.list.length, unit: v.unit || 'cells', total: 0 };
    var transfer = [];
    POPS.forEach(function (name) {
      var l = w[name].list, a = new Float32Array(l.length * 5);
      for (var i = 0, k = 0; i < l.length; i++, k += 5) {
        var c = l[i];
        a[k] = c.x; a[k + 1] = c.y; a[k + 2] = c.g; a[k + 3] = c.drawColor; a[k + 4] = c.rv;
      }
      msg.pops[name] = a; transfer.push(a.buffer);
      msg.total += l.length;
    });
    for (var key in extra) msg[key] = extra[key];
    return [msg, transfer];
  }

  function workerMain(self) {
    var v, w, running = false, wanted = true, timer = 0, steps = 0, limit = 0, ms = 0;
    function send() {
      var s = snapshot(w, v, { steps: steps, running: running, capped: capped(), ms: ms });
      wanted = false;
      self.postMessage(s[0], s[1]);
    }
    function capped() { return limit > 0 && total() >= limit; }
    function total() { var n = 0; POPS.forEach(function (p) { n += w[p].list.length; }); return n; }
    function loop() {
      timer = 0;
      if (!running) return;
      if (capped()) { running = false; send(); return; }
      var t0 = Date.now();
      v.run(w); steps++;
      ms = ms ? ms * .9 + (Date.now() - t0) * .1 : Date.now() - t0;
      if (wanted) send();
      timer = setTimeout(loop, 0);
    }
    function start() { if (!timer && running) timer = setTimeout(loop, 0); }
    self.onmessage = function (e) {
      var m = e.data;
      if (m.cmd === 'init' || m.cmd === 'reset') {
        if (m.variant) v = V[m.variant] || V.utopia;
        if (m.limit !== undefined) limit = m.limit;
        w = new World(v); v.setup(w); steps = 0; ms = 0;
        if (m.play !== undefined) running = m.play;
        send(); start();
      } else if (m.cmd === 'play') { running = true; start(); send(); }
      else if (m.cmd === 'pause') { running = false; send(); }
      else if (m.cmd === 'limit') { limit = m.limit; }
      else if (m.cmd === 'want') { wanted = true; if (!running) send(); }
      else if (m.cmd === 'mouse') { w.mx = m.x; w.my = m.y; }
      else if (m.cmd === 'press' && v.press) { w.mx = m.x; w.my = m.y; v.press(w, m.x, m.y); if (!running) send(); }
      else if (m.cmd === 'drag' && v.drag) { w.mx = m.x; w.my = m.y; v.drag(w, m.x, m.y); if (!running) send(); }
    };
  }

  /* ---------- drawing (render() in Cell.pde) ---------- */

  // Each style maps a population to draw calls: [diameter as a multiple of rangeOfVision, fill, stroke].
  // Fills and strokes are functions of the agent's green value (g) and drawColor (k).
  function gray(v) { return 'rgb(' + v + ',' + v + ',' + v + ')'; }
  function cellFill(g) { return 'rgb(255,' + g + ',0)'; }
  function K(g, k) { return gray(k); }
  function C(g) { return cellFill(g); }
  function fixed(s) { return function () { return s; }; }
  var BLACK = fixed('#000'), WHITE = fixed('#fff'), TURQ = fixed('rgb(64,224,208)');
  var G200 = fixed(gray(200)), G150 = fixed(gray(150));
  var PIN = [[1, WHITE, BLACK], [.25, BLACK, BLACK]];
  var STYLES = {
    standard: {
      paths: [[.25, BLACK, BLACK]],
      scouts: [[.25, K, K]],
      nodes: [[.5, G200, G200]],
      cells: [[1, C, K]],
      landmarks: [[2, TURQ, WHITE]]
    },
    districts: {
      paths: [[.25, G200, G200]],
      scouts: [[.25, K, K]],
      nodes: [[.25, G150, G150]],
      cells: [[1, C, K], [.25, C, C]],
      landmarks: PIN
    },
    paths: {
      paths: [[.25, BLACK, BLACK]],
      scouts: [[.25, K, K]],
      nodes: [[.25, G150, G150]],
      cells: [[1, C, K], [.25, K, K]],
      landmarks: PIN
    },
    nodes: {
      paths: [[.25, BLACK, BLACK]],
      scouts: [[.25, K, K]],
      nodes: [[.5, BLACK, BLACK]],
      cells: [[1, C, K]],
      landmarks: [[1, TURQ, WHITE]]
    }
  };

  // Agents are batched by colour into one path each, which keeps tens of thousands of dots fast.
  function drawPop(ctx, a, calls) {
    for (var c = 0; c < calls.length; c++) {
      var call = calls[c], groups = new Map();
      for (var k = 0; k < a.length; k += 5) {
        var f = call[1](a[k + 2], a[k + 3]), s = call[2](a[k + 2], a[k + 3]), key = f + '|' + s;
        var p = groups.get(key);
        if (!p) groups.set(key, p = new Path2D());
        var r = a[k + 4] * call[0] / 2;
        p.moveTo(a[k] + r, a[k + 1]);
        p.arc(a[k], a[k + 1], r, 0, 6.2832);
      }
      groups.forEach(function (p, key) {
        var i = key.indexOf('|');
        ctx.fillStyle = key.slice(0, i); ctx.fill(p);
        ctx.strokeStyle = key.slice(i + 1); ctx.stroke(p);
      });
    }
  }

  /* ---------- the page side ---------- */

  var SCRIPT = typeof document !== 'undefined' && document.currentScript ? document.currentScript.src : '';

  function create(canvas, opts) {
    opts = opts || {};
    var ctx = canvas.getContext('2d');
    var name = V[opts.variant] ? opts.variant : 'utopia';
    var last = null, view = { s: 1, ox: 0, oy: 0, dpr: 1 }, raf = 0, visible = true;
    var state = { running: false, capped: false, count: 0, unit: 'cells', steps: 0 };
    var wantPlay = opts.autoplay !== false;
    var worker = new Worker(SCRIPT);

    worker.onmessage = function (e) {
      last = e.data;
      state.running = last.running; state.capped = last.capped;
      state.count = last.count; state.unit = last.unit; state.steps = last.steps;
      if (!raf) raf = requestAnimationFrame(paint);
    };
    function paint() {
      raf = 0;
      draw();
      if (opts.onUpdate) opts.onUpdate(state);
      if (state.running && visible) worker.postMessage({ cmd: 'want' });
    }
    function draw() {
      if (!last) return;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(view.s * view.dpr, 0, 0, view.s * view.dpr, view.ox * view.dpr, view.oy * view.dpr);
      ctx.lineWidth = 1;
      var v = V[name], st = STYLES[v.style || 'standard'];
      for (var i = 0; i < v.order.length; i++) drawPop(ctx, last.pops[v.order[i]], st[v.order[i]]);
    }
    function fit() {
      var r = canvas.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
      var cw = Math.max(1, Math.round(r.width * dpr)), ch = Math.max(1, Math.round(r.height * dpr));
      if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
      var s = Math.min(r.width / W, r.height / H) * (opts.zoom || 1);
      view = { s: s, ox: r.width / 2 - 400 * s, oy: r.height / 2 - 300 * s, dpr: dpr };
      draw();
    }
    function toWorld(e) {
      var r = canvas.getBoundingClientRect();
      return { x: (e.clientX - r.left - view.ox) / view.s, y: (e.clientY - r.top - view.oy) / view.s };
    }

    var down = false;
    canvas.addEventListener('pointerdown', function (e) {
      var p = toWorld(e);
      down = true;
      if (V[name].drag) { canvas.setPointerCapture(e.pointerId); worker.postMessage({ cmd: 'drag', x: p.x, y: p.y }); }
      else worker.postMessage({ cmd: 'press', x: p.x, y: p.y });
    });
    canvas.addEventListener('pointermove', function (e) {
      var p = toWorld(e);
      worker.postMessage({ cmd: down && V[name].drag ? 'drag' : 'mouse', x: p.x, y: p.y });
    });
    window.addEventListener('pointerup', function () { down = false; });
    window.addEventListener('pointercancel', function () { down = false; });

    // Pause while the canvas is off screen or the tab is hidden, and pick up again on return.
    function setVisible(vis) {
      if (vis === visible) return;
      visible = vis;
      if (wantPlay) worker.postMessage({ cmd: vis ? 'play' : 'pause' });
    }
    if ('ResizeObserver' in window) new ResizeObserver(fit).observe(canvas);
    else window.addEventListener('resize', fit);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) { setVisible(es[es.length - 1].isIntersecting && !document.hidden); })
        .observe(canvas);
    }
    document.addEventListener('visibilitychange', function () { setVisible(!document.hidden); });

    fit();
    worker.postMessage({ cmd: 'init', variant: name, limit: opts.limit || 0, play: wantPlay && visible });

    return {
      setVariant: function (n) {
        name = V[n] ? n : 'utopia';
        if (state.capped) wantPlay = true;
        worker.postMessage({ cmd: 'reset', variant: name, play: wantPlay && visible });
      },
      reset: function () {
        if (state.capped) wantPlay = true;
        worker.postMessage({ cmd: 'reset', play: wantPlay && visible });
      },
      play: function () { wantPlay = true; worker.postMessage({ cmd: 'play' }); },
      pause: function () { wantPlay = false; worker.postMessage({ cmd: 'pause' }); },
      setLimit: function (n) { worker.postMessage({ cmd: 'limit', limit: n }); },
      get state() { return state; },
      get variant() { return name; }
    };
  }

  /* ---------- entry ---------- */

  var api = { create: create, variants: V, World: World, snapshot: snapshot };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else if (typeof window === 'undefined' && typeof self !== 'undefined' && typeof importScripts === 'function') workerMain(self);
  else window.CitySim = api;
})();
