// crews.js - part of the school game (index.html lists every file).
//  The construction crews: they come in every morning, walk to their project,
//  and build it tile by tile. (Methods of the school scene.)
//
//  A worker is a walker (people.js) with: project (its id), job ({ i } of the
//  step's jobs, or null).

Object.assign(SchoolScene.prototype, {

  startCrews() {
    this.crew = [];
  },

  // Every morning, also in summer: everyone comes in again.
  crewsMorning() {
    this.crew.forEach((w) => {
      this.takeOff(w);
      w.job = null;
    });
    for (const p of this.projects) {
      const phase = this.activePhase(p);
      if (phase && phase.steps) {
        phase.steps.forEach((s) => s.jobs.forEach((j) => { j.by = null; }));
      }
    }
  },

  updateCrews(ms) {
    if (this.projects.length === 0 && this.crew.length === 0) {
      return;
    }
    const minutes = ms / TIME.msPerMinute * (this.phase === 'summer' ? CREW.summerSpeed : 1);
    // A crew for every project; the others go home.
    for (const project of this.projects) {
      const phase = this.activePhase(project);
      const wanted = phase && phase.state === 'building' ? (project.big ? CREW.big : CREW.size) : 0;
      const have = this.crew.filter((w) => w.project === project.id).length;
      for (let n = have; n < wanted; n++) {
        const worker = { id: this.nextPersonId++, project: project.id, job: null, isCrew: true };
        this.makeWalker(worker, 'crew', WALK_SPEED.crew, Object.assign(this.randomLook(0xf79617, true), { hat: 0xf9c22b }));
        this.crew.push(worker);
      }
    }
    for (const w of this.crew.slice()) {
      const project = this.projects.find((p) => p.id === w.project);
      if (!project) {
        this.leaveCrew(w, ms);
        continue;
      }
      const why = this.whyNoWork(project);
      if (!w.here) {
        if (!why) {
          this.putOn(w, SCHOOL_PATH.left + w.id % 2, MAP_HEIGHT - 1);
        }
        continue;
      }
      if (why) {
        // Nothing to do now: wait where they are, or go home at night.
        this.walk(w, ms);
        continue;
      }
      this.workOn(w, project, ms, minutes);
    }
  },

  // Work on a project: pick a job, walk there, do it.
  workOn(w, project, ms, minutes) {
    const phase = this.activePhase(project);
    const step = phase.steps[phase.at];
    let job = w.job !== null ? step.jobs.find((j) => j.i === w.job) : null;
    if (!job) {
      job = this.nextJob(w, step);
      w.job = job ? job.i : null;
      if (!job) {
        this.walk(w, ms);
        return;
      }
      job.by = w.id;
      const goals = this.around4(job.i).concat(step.key === 'slab' || step.key === 'cover' || step.key === 'pipes' || step.key.startsWith('system') ? [job.i] : [])
        .map((i) => ({ x: this.tileX(i), y: this.tileY(i) }));
      w.path = goals.some((t) => t.x === w.tileX && t.y === w.tileY) ? [] : this.findPathToAny(w.tileX, w.tileY, goals, 'crew') || [];
    }
    this.walk(w, ms);
    if (!this.hasArrived(w)) {
      return;
    }
    job.left -= minutes;
    if (this.speed <= 2 && step.noisy && chance(0.02)) {
      this.hammerSound(w);
    }
    if (job.left <= 0) {
      if (this.finishJob(project, phase, step, job)) {
        step.jobs = step.jobs.filter((j) => j !== job);
        w.job = null;
      } else {
        job.by = null;   // someone stands in the way: later
        job.after = this.minute + 3;
        w.job = null;
      }
    }
  },

  // Only a crew that can be seen is heard.
  hammerSound(w) {
    if (this.cameras.main.worldView.contains(w.x, w.y)) {
      playSound(this, 'hammer');
    }
  },

  // The closest job that nobody does yet.
  nextJob(w, step) {
    let best = null;
    let bestDistance = Infinity;
    for (const j of step.jobs) {
      if (j.by !== null || (j.after && j.after > this.minute && j.after < this.minute + 10)) {
        continue;
      }
      const distance = Math.abs(this.tileX(j.i) - w.tileX) + Math.abs(this.tileY(j.i) - w.tileY);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = j;
      }
    }
    return best;
  },

  // Their project is done: walk off the map.
  leaveCrew(w, ms) {
    if (w.here && !w.leaving) {
      w.leaving = true;
      w.path = this.findPath(w.tileX, w.tileY, SCHOOL_PATH.left + w.id % 2, MAP_HEIGHT - 1, 'crew') || [];
    }
    if (w.here) {
      this.walk(w, ms);
    }
    if (!w.here || this.hasArrived(w)) {
      this.dropPicture(w);
      this.crew = this.crew.filter((o) => o !== w);
    }
  },
});

NEW_GAME_STEPS.push('startCrews');
TIME_STEPS.push('updateCrews');
SAVED.push('crew');
