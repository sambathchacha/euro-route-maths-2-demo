export function resources(root) {
  const set = new Set();
  root.traverse((o) => {
    if (o.geometry) set.add(o.geometry);
    if (o.isInstancedMesh || (o.isLight && o.dispose)) set.add(o);
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      if (!m) continue;
      set.add(m);
      for (const t of Object.values(m)) if (t?.isTexture) set.add(t);
      for (const t of Object.values(m.uniforms || {}))
        if (t.value?.isTexture) set.add(t.value);
    }
  });
  return set;
}
export function registry() {
  const refs = new Map();
  function retain(items) {
    for (let item of items) refs.set(item, (refs.get(item) || 0) + 1);
    return () => {
      for (let item of items) {
        const n = refs.get(item) - 1;
        if (n) refs.set(item, n);
        else {
          refs.delete(item);
          item.dispose();
        }
      }
    };
  }
  return { retain, refs };
}
