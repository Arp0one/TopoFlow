# TopoFlow roadmap

Inventory updated on 6 November 2026 from the code and `git log`.

**Repository state**: version 1.0.0, tagged `v1.0.0`, on the single `main` branch.

## Done

### Header

- [x] TopoFlow logo, full version in a small badge (read from `package.json`), hidden on small screens
- [x] Project name editable in place
- [x] Segmented Edit / Read switch
- [x] Sun / moon theme button (light / dark) and flag language selector (FR / EN)
- [x] Softer themes: dark less dark with more readable text, light less white
- [x] Export button with a backup reminder dot
- [x] Notifications (toasts) under the header
- [x] Tab title "TopoFlow - <workspace>"
- [x] Quick search button:
  - "Search… Ctrl K" field (⌘ K on Mac) on computers;
  - magnifier alone on mobile.
- [x] Save status:
  - file saving in Chrome and Edge, with the "Saved" status and its menu;
  - Firefox and Safari keep the JSON export;
  - clearly visible error when saving fails.
- [x] Project name:
  - truncated with "…";
  - not editable in read mode.
- [x] Name character counter while typing:
  - "12/40", orange from 35, red at 40;
  - typing blocked at 40 characters.
- [x] Theme: the icon shows the action (moon to go dark, sun to go light), explicit tooltip, system theme on the first visit
- [x] Language:
  - browser language (FR or EN) on the first visit;
  - flag menu with chevron, width fitted to its content, check mark near the name.
- [x] Non-blocking export reminder:
  - dot after 20 changes without an export, never on an empty project;
  - date of the last save in the export window.
- [x] Accessibility:
  - tooltips on all icon buttons;
  - visible keyboard focus, consistent tab order;
  - Escape returns the focus to the language selector;
  - grey text meeting WCAG AA in light and dark.
- [x] Checked on mobile (390 and 360 px) with a 40-character name, in light and dark

### Topology

- [x] React Flow canvas: drag and drop from the library, zoom, move, multiple selection
- [x] Optional grid and grid snapping (step of 32)
- [x] Device overlap prevention (`normalizeLayout`) and position locking
- [x] Orthogonal cable routing around devices (A*), including in exports
- [x] Optional moving traffic on the cables of the diagram, on screen only
- [x] One list of cable types for the diagram and the racks (RJ45 copper, multimode and single-mode fibre, DAC / Twinax, AOC, SAS copper), plus site-to-site VPN on the diagram
- [x] Cables: real ports, label, carrier / provider, bandwidth, colour, dashed line
- [x] Carrier can be entered on cables, including towards Internet
- [x] Readable minimap (single view frame)
- [x] New types: UPS, smartphone, tablet, camera, access control, connected object, TV, video recorder, EV charger, IPBX, alarm, remote user
- [x] Redesigned icons: unified two-tone pictogram set (`NetworkSymbol`, `deviceIcons`)
- [x] Compact logo picker, default logos chosen in one click and referenced without being copied
- [x] Logo import in the object's properties
- [x] Administration link on the object, clickable in PDF and SVG exports
- [x] Consistent ports per device type (`portPresets`: offered values, default, maximum)
- [x] Quick search Ctrl / ⌘ K (name, IP, type)
- [x] Display filters: by type, by site, VLAN highlight
- [x] Free object: any device missing from the library, with a chosen displayed type
- [x] Firewall and router interfaces (several addresses, VLANs), domain names with expiry

### Racks

- [x] Readable U height, adjustable device height
- [x] UniFi-style ports: numbered markers, uplink / WAN / PoE badges, tooltip, legend
- [x] Two odd / even rows beyond 24 ports
- [x] Mixed ports: several groups of different types (RJ45, RJ45 mGig, SFP, SFP+, SFP28, QSFP+)
- [x] Rack reduction with automatic device shift (refused only if the sum of heights exceeds it)
- [x] Changing a device's height pushes its neighbours
- [x] Rack selector with tabs and "New rack" button (overview removed)
- [x] Collapsible panes with chevrons
- [x] "Outside rack" / "In a rack" inventory with an "Install" button
- [x] Modernised overall design, light and dark, on screen and in exports
- [x] Properties panel: name, location, ports, role and PoE per port, visibility on the diagram
- [x] New device created directly in a rack, with optional addition to the topology
- [x] Physical patching between ports, cable type chosen on click, links shown on hover
- [x] Cord colours by bandwidth, in matte tones close to real cables

### Floor plans

- [x] Several plans per project, arranged by building and level
- [x] Imported background (PNG, JPG or PDF), scale calibration, graphic scale
- [x] Wall drawing with thickness, exact length, angle, joins at ends, multiple selection
- [x] Right click, Escape or double click to finish drawing
- [x] Dimensions and areas
- [x] Racks shown to scale (top-view footprint, marked front)
- [x] Mini rack front on hover or focus
- [x] Free placement of racks and devices, without snapping
- [x] Import / export of a single plan as JSON
- [x] Wi-Fi access points and estimated coverage map (2.4 / 5 / 6 GHz, wall losses, power or area announced by the manufacturer)
- [x] Cameras: field of view stopped by walls, direction, angle, range
- [x] Ceiling or wall mounting of access points and cameras (wall snapping, height in 3D)
- [x] Limit of 2,000 walls per plan

### Presentation mode

- [x] Read-only full screen, device details on click in the topology
- [x] Racks in 3D: devices and ports to scale, cords plugged into ports, LEDs, preset views
- [x] Plans in 3D: walls, racks at their height, Wi-Fi coverage and camera fields on the floor

### Addressing

- [x] Editable table: IP, mask, VLAN, MAC
- [x] Search in the table
- [x] Checks: duplicate IP addresses, consistency with the VLAN subnet
- [x] Excel export of the addressing plan

### Exports

- [x] Topology as PNG / PDF captured on screen (faithful to the theme and active filters)
- [x] Topology as SVG redrawn from the model
- [x] Racks and plans as PNG / PDF
- [x] Optional title block (title, date, version, legend) under PNG and PDF
- [x] Default logos embedded in standalone exports
- [x] JSON of the whole project or a single workspace (Topology, Racks, Plan)

### My projects

- [x] List of projects saved in the browser, opening and deleting a project
- [x] Unreadable projects listed separately and downloadable; erasure of all browser data
- [x] Open workspace, plan and rack kept on reload
- [x] New project, JSON import (validation and precise error messages)
- [x] Automatic saving to IndexedDB, with validation before each write
- [x] Undo / redo (60 states)
- [x] Backup reminder and persistent storage request

### Help

- [x] Visual help: one screenshot per topic with numbered markers and one sentence per marker (start, topology, racks, plans, addressing, presentation, saving), keyboard shortcuts; screenshots regenerated by `npm run help:captures`

### Legal

- [x] Legal notice (anonymous private publisher, Infomaniak host)
- [x] Privacy policy (no data collected, local storage)
- [x] Terms of use
- [x] Pages available in French and English
- [x] Official address topoflow.fr given in the legal notice and the footer of the site

### Tests, security, hosting

- [x] Vitest unit tests (231) and Playwright e2e tests (119)
- [x] Upload limits:
  - JSON project: 25 MB;
  - logo: 2 MB;
  - plan background: 12 MB;
  - PDF: 25 MB.
- [x] JSON validation:
  - Zod schemas with bounds;
  - referential checks;
  - duplicate identifiers;
- [x] Imported SVG files sanitised by DOMPurify then converted to PNG (never injected into the DOM)
- [x] `dist/` under 10 MB (about 9.3 MB, of which 3.8 MB of pictures for the presentation pages)
- [x] topoflow.fr domain
- [x] ESLint with layer rules, continuous integration and Dependabot
- [x] Installable application (PWA) with offline use
- [x] Elastic License 2.0, security policy and issue forms

## To do

### Publication

- [ ] Create the public history, then the GitHub repository
- [ ] Add the security report link once the repository address is known, and enable private vulnerability reporting
- [ ] Add a copy of the history outside this computer

### Plans

- [ ] Attach to the nearest wall an access point or camera switched to wall mounting in its properties (today: at the next move)
- [ ] Wall-mounted access point: directional coverage (today: radiates in all directions)

### Tests

- [ ] Stabilise the e2e test "the same message again replaces the previous one" (`toasts.spec.ts`), which failed once in the full suite; the cable drag test, flaky before, has not failed for a long time.
- [ ] E2e tests for Wi-Fi access points, cameras, mounting and 3D views (checked by hand and by unit tests)
- [ ] Run the e2e tests in Firefox
- [ ] Run the e2e tests before each release

### Security

- [x] `Strict-Transport-Security`: sent by the host (one year)
- [x] Minor updates of the dependencies: `npm audit` finds nothing (8 December 2026)
- [ ] Major updates after the release, one at a time: ESLint 10 (9 is no longer supported), Vite 8, pdf.js, Lucide, TypeScript 7, React Flow 13; Node 24 or 26 before 30 April 2027

### Maintenance

- [x] CSS split into one file per part of the app (`src/styles/`).
- [x] `Editor`, `Inspector`, `renderProjectSvg` split into focused hooks, components and functions.
- [x] Long components split: no function above 300 lines (`Canvas`, `PlansWorkspace`, `Plan3DView`, `RackWorkspace`, `RackDevicePanel`, `RackBoard`, `RackDeviceFace`).
- [x] CSS: `!important` reduced from 74 to 20; those left are justified (screen-reader text, reduced motion, focus, presentation, inline styles of React Flow).
- [x] CSS: selectors written several times merged, only where the order provably does not matter (seven left on purpose), unused rules and variables removed
- [x] A workspace no longer imports another one (checked by ESLint); cable routing split by step

### Security

- [ ] Storage quota: after a failed save, try again without waiting for the next change
- [x] Security headers (`public/.htaccess`): forced HTTPS, CSP, X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Permissions-Policy

### Decided after the topology review (7 November 2026)

Done: adding from the library never replaces a device, search by MAC and serial, a zone can move with its content; lifecycle section with a badge on the card, status, SSIDs on access points, IPv6; bandwidth checked against the ports, LACP aggregates, stacks and high-availability pairs, manual waypoints on cables; physical and logical views of the same diagram, with real cables entered once and views per site; CSV inventory import, customer version of diagram exports, version history with comparison; on-screen legend of links and VLANs, trunk links, the project's named VLAN list.

Rejected: Visio and draw.io exports.

### Before release

- [x] Help screenshots regenerated at 1440 px (8 December 2026)
- [ ] Regenerate those of the presentation page (`npm run landing:captures`)

### Hosting

- [x] Search engines: title, description, canonical address, sharing tags, JSON-LD, `robots.txt`, `sitemap.xml`
- [ ] Declare the site in Google Search Console and Bing Webmaster Tools
- [x] Presentation page as the home page (`/`, `/en/`, `src/landing/`), the app at `/app/`
- [x] Quote workspace removed (7 December 2026): it served sales more than network administrators
- [x] Footer with the legal links, and a page each for the legal notice, privacy policy and terms (`/`, `/en/`)
- [x] Pages for cookies and the licence (with the licences of third-party components); every statement checked against the code or an official source
- [ ] Accessibility assessment (not mandatory here; no statement is published without one)
- [x] Server logs: the privacy policy refers to Infomaniak's for how long they are kept, and says the publisher does not consult them (to review if that changes)
- [x] Contact address shown in the footer and the legal pages: contact@topoflow.fr
- [ ] The legal pages say the code is public: publish it on GitHub before putting the site online
- [ ] Create the mailbox contact@topoflow.fr and test it before putting the site online
- [ ] After putting it online: check `/`, `/en/` and `/app/`, and the installed app
- [x] HTTPS: valid Let's Encrypt certificate (checked on 7 November 2026, renewal due before 19 January 2027)

## Other features

- **Multi-site**
  - Sites with assigned devices.
  - Site-to-site VPN links between sites.
- **Services**: Internet (cloud), Cloud.
- **Virtualisation**: hypervisors with nested virtual machines.
- **Zones**: lockable background zones that do not block devices.
- **Diagram layout**
  - Alignment and distribution.
  - Duplication.
  - Replacing a device with another type, from its properties.
- **Detailed device properties**
  - Manufacturer, model, serial number, operating system, location.
  - Administration URL.
  - Notes.
  - Named ports, with a VLAN per port.
- **Personal logo library**
  - PNG, SVG and JPG import.
  - 23 brand logos provided (`public/logos/brands/`).
- **Keyboard shortcuts**
  - Undo / redo.
  - Duplicate.
  - Delete.
  - Deselect.
  - Save.
- **Read mode**: viewing with no risk of changing anything.
- **Bilingual interface**: French and English, default device names translated.
- **Mobile interface**: library folded at startup, adapted toolbars.
- **Robustness**
  - Automatic replacement of the old demo project.
  - Protection of local projects on import, which creates a new copy.

## Points to watch

- **Brand logos**: check each brand's terms of use before wide distribution. They are kept, with a notice in the README.
