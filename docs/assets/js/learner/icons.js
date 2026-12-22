// Icons only the learner page needs, drawn like the shared sprite (24px grid, 1.75 stroke) with a soft second tone.
(() => {
const LINE = {
  code: '<path d="m8.5 7-5 5 5 5m7-10 5 5-5 5"/>',
  commit: '<circle class="t" cx="12" cy="12" r="3.75"/><path d="M2.5 12h5.75m7.5 0h5.75"/>',
  branch: '<circle class="t" cx="6.5" cy="5.5" r="2.5"/><circle class="t" cx="6.5" cy="18.5" r="2.5"/><circle class="t" cx="17.5" cy="7.5" r="2.5"/><path d="M6.5 8v8m11-6c0 3.5-3 4-6 4.4-2.600.4-4.500.8-5 1.900"/>',
  pull: '<circle class="t" cx="6" cy="5.500" r="2.500"/><circle class="t" cx="6" cy="18.500" r="2.500"/><circle class="t" cx="18" cy="18.500" r="2.500"/><path d="M6 8v8m12 0V9.500a3 3 0 0 0-3-3h-3m2.500-3-3 3 3 3"/>',
  merged: '<circle class="t" cx="6.500" cy="5.500" r="2.500"/><circle class="t" cx="6.500" cy="18.500" r="2.500"/><circle class="t" cx="17.500" cy="13" r="2.500"/><path d="M6.500 8v8m0-8c.5 3 3.500 5 8.500 5"/>',
  clock: '<circle class="t" cx="12" cy="12" r="9"/><path d="M12 7v5.200l3.300 2"/>',
  copy: '<rect class="t" x="8.500" y="8.500" width="12" height="12" rx="3"/><path d="M5.500 15.500h-.2A1.800 1.800 0 0 1 3.500 13.700V5.500a2 2 0 0 1 2-2h8.200a1.800 1.800 0 0 1 1.800 1.800v.2"/>',
  sliders: '<path d="M3.500 7.500h8m6 0h3m-17 9h3m6 0h8"/><circle class="t" cx="14.500" cy="7.500" r="2.750"/><circle class="t" cx="9.500" cy="16.500" r="2.750"/>',
  undo: '<path d="M4 9.500h10a5.500 5.500 0 0 1 0 11H9m-1-15-4 4 4 4"/>',
  eye: '<path class="t" d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12Z"/><circle cx="12" cy="12" r="2.750"/>',
  dir: '<path class="t" d="M3 7.200A2.200 2.200 0 0 1 5.200 5h3.600c.6 0 1.100.2 1.500.6l1.300 1.300c.4.4 1 .6 1.500.6h5.700A2.200 2.200 0 0 1 21 9.700v7.100a2.200 2.200 0 0 1-2.200 2.200H5.200A2.200 2.200 0 0 1 3 16.800Z"/>',
  "f-code": '<path class="t" d="M6 3.500h8l4.500 4.500v10.500a2 2 0 0 1-2 2H6.500a2 2 0 0 1-2-2V5a1.500 1.500 0 0 1 1.500-1.500Z"/><path d="m9.700 11.500-2 2.200 2 2.200m3.800-4.400 2 2.200-2 2.200"/>',
  "f-data": '<path class="t" d="M6 3.500h8l4.500 4.500v10.500a2 2 0 0 1-2 2H6.500a2 2 0 0 1-2-2V5a1.500 1.500 0 0 1 1.500-1.500Z"/><path d="M10 10.500c-1.500 0-1 1.500-1.300 2.300-.1.500-.700.700-1.200.7.500 0 1.100.2 1.200.7.300.8-.2 2.300 1.300 2.300m3-6c1.500 0 1 1.500 1.300 2.300.1.500.700.7 1.200.7-.5 0-1.100.2-1.200.7-.3.8.2 2.300-1.300 2.300"/>',
  "f-doc": '<path class="t" d="M6 3.500h8l4.500 4.500v10.500a2 2 0 0 1-2 2H6.500a2 2 0 0 1-2-2V5a1.500 1.500 0 0 1 1.500-1.500Z"/><path d="M8 11h7m-7 3h7m-7 3h4"/>',
  "f-image": '<rect class="t" x="3.500" y="4.500" width="17" height="15" rx="3"/><circle cx="8.700" cy="9.500" r="1.500"/><path d="m4 17 4.500-4 3 2.500 4-4.500 5 5"/>',
  "f-test": '<path class="t" d="M9.500 3.500v6l-5 8.300a1.800 1.800 0 0 0 1.500 2.700h12a1.800 1.800 0 0 0 1.500-2.700l-5-8.300v-6"/><path d="M8 3.500h8M7.500 14.500h9"/>',
  "f-lock": '<rect class="t" x="4.500" y="10" width="15" height="10.500" rx="3"/><path d="M8 10V7.500a4 4 0 0 1 8 0V10m-4 4v2.500"/>',
};
const group = 'fill="none" stroke="currentColor" stroke-width="1.750" stroke-linecap="round" stroke-linejoin="round"';
const symbols = Object.entries(LINE).map(([name, body]) => `<symbol id="i-${name}" viewBox="0 0 24 24"><g ${group}>${body.replaceAll('class="t"', 'fill="currentColor" fill-opacity="0.16"')}</g></symbol>`).join("");
document.body.insertAdjacentHTML("afterbegin", `<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" style="position:absolute;width:0;height:0;overflow:hidden"><defs>${symbols}</defs></svg>`);
})();
