// The overview uses the same terrain and coordinates as the driving view.
export function createAtlas(renderer) {
  const el = id => document.getElementById(id);
  const dialog = el('atlas'), plot = el('atlas-plot'), player = el('atlas-player');
  const base = el('atlas-base'), lines = el('atlas-line').querySelectorAll('polyline');
  const markers = el('atlas-zones'), list = el('atlas-list'), items = el('atlas-items');
  let world, zones, current, previousItems, painted = false;

  function axis(id, values) {
    el(id).replaceChildren(...Array.from(values, value => {
      const label = document.createElement('span');
      label.textContent = value;
      return label;
    }));
  }
  axis('atlas-columns','ABCDEFGH');
  axis('atlas-rows','123456');

  function place(node, point) {
    node.style.left = (point.x / world.width * 100) + '%';
    node.style.top = (point.y / world.height * 100) + '%';
    return node;
  }
  function setWorld(data) {
    world = data;
    zones = world.deliveryStops.map(id => world.stops.find(s => s.id === id));
    plot.style.aspectRatio = world.width + '/' + world.height;
    el('atlas-line').setAttribute('viewBox', '0 0 ' + world.width + ' ' + world.height);
    el('atlas-name').textContent = world.name;
    markers.replaceChildren();
    list.replaceChildren();
    zones.forEach((zone, i) => {
      const pin = document.createElement('b'), row = document.createElement('li');
      pin.textContent = i + 1;
      pin.title = zone.name;
      row.append(pin.cloneNode(true), zone.name);
      list.append(row);
      markers.append(place(pin, zone));
    });
    painted = false;
  }
  function draw() {
    if (!dialog.open || !world) return;
    if (!painted) {
      base.height = Math.round(base.width * world.height / world.width);
      renderer.paintOverview(base.getContext('2d'));
      painted = true;
    }
    const {me, mission, cargo, weapons, route} = current;
    const target = zones.find(s => s.id === mission?.target);
    const key = JSON.stringify([Boolean(me), mission?.target, cargo, weapons]);
    if (key !== previousItems) {
      previousItems = key;
      zones.forEach((zone,i) => {
        markers.children[i].classList.toggle('selected', zone === target);
        list.children[i].classList.toggle('selected', zone === target);
      });
      items.replaceChildren(...[...cargo,...weapons].map(item => {
        const icon = document.createElement('i');
        icon.className = (item.weapon || 'parcel') + '-symbol';
        icon.title = item.name || (item.weapon === 'smg' ? 'Автомат' : 'Пулемёт');
        return place(icon, item);
      }));
      el('atlas-key').hidden = !me;
      player.hidden = !me;
      el('atlas-hint').textContent = target
        ? 'Сдайте груз в выделенной зоне. Внутри круга нажмите E.'
        : 'Заберите груз клавишей E. Здесь подсветится нужная зона сдачи.';
    }
    const points = route.map(p => p.x + ',' + p.y).join(' ');
    for (const line of lines) line.setAttribute('points', points);
    if (me) {
      place(player,me);
      player.style.rotate = me.angle + 'rad';
    }
  }
  return {
    setWorld,
    update(me, mission, cargo, weapons, route = []) {
      current = {me, mission, cargo, weapons, route};
      draw();
    },
    get open() { return dialog.open; },
    show() {
      previousItems = null;
      dialog.showModal();
      draw();
    },
    close() { dialog.close(); },
  };
}
