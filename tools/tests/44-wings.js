// The Wings tab: optional, painted over rooms, and classes that fit prefer them.
module.exports = {
  'wings: classes prefer their own wing': async (page, check) => {
    const r = await page.run(() => {
      const s = T.s;
      T.build();
      const plan = () => { s.lessons = []; s.autoSchedule(); };
      plan();
      const rooms = s.roomsFor('classroom');
      const share = (grade, room) => {   // the lessons of a grade that are in the room
        const all = s.lessons.filter((l) => l.grade === grade && l.room);
        return all.filter((l) => l.room === room.id).length / all.length;
      };
      const mean = (n, get) => { let sum = 0; for (let k = 0; k < n; k++) { plan(); sum += get(); } return sum / n; };
      const before = mean(6, () => share(9, rooms[3]));
      const zone = s.addZone();
      s.setZone(zone, { grade: 9 });
      const painted = s.paintZone([rooms[3].tiles[0]], zone.id);
      const whole = rooms[3].tiles.every((i) => s.zoneAt[i] === zone.id);
      const after = mean(6, () => share(9, rooms[3]));
      const others = mean(6, () => (s.lessons.filter((l) => l.room === rooms[3].id && l.grade !== 9).length));
      const lessons = s.lessons.length;
      const name = zone.name;
      const grass = s.paintZone([0], zone.id);
      const saved = JSON.parse(JSON.stringify(s.snapshot()));
      s.deleteZone(zone.id);
      return { before, after, others, painted, whole, lessons, name, grass, saved: !!(saved.data.zones[zone.id] && saved.data.zoneAt.includes(zone.id)), left: s.zoneAt.filter((z) => z).length, holes: s.lessons.filter((l) => !l.teacher || !l.room).length };
    });
    page.report('9th graders in the room: ' + Math.round(r.before * 100) + '% before, ' + Math.round(r.after * 100) + '% as their wing; other lessons there: ' + r.others.toFixed(1));
    check(r.painted && r.whole, 'one click paints the whole room');
    check(!r.grass, 'grass can\'t be painted');
    check(r.after > r.before + 0.3, 'the class prefers its wing');
    check(r.lessons === 28 && r.holes === 0, 'every lesson still has a teacher and a room: ' + r.lessons + ', holes ' + r.holes);
    check(/Fresh/.test(r.name), 'a freshman wing gets its name: ' + r.name);
    check(r.saved, 'wings are saved');
    check(r.left === 0, 'a deleted wing leaves nothing behind');
  },
};
