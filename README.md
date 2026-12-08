# TopoFlow

Network documentation editor built with React and TypeScript, with an interface in French and English. The first launch shows an empty project named `nouveau-projet`, with no preloaded devices or connections.

**Application: [topoflow.fr](https://topoflow.fr)**, its only official address. The home page presents TopoFlow; the application itself is at [topoflow.fr/app/](https://topoflow.fr/app/).

Source code available under the [Elastic License 2.0](LICENSE): you may read the code, modify it and host it for yourself or internally, and redistribute it, but you may not offer it to third parties as a hosted service.

## Report a problem or suggest an idea

Open an [issue](../../issues/new/choose) and choose the **Bug** or **Suggestion** form, after checking that it does not already exist among the [open issues](../../issues).

> **Never publish your data.** Issues are public. Do not attach your project (JSON file) or any screenshot showing IP addresses, machine names, floor plans, serial numbers or passwords.

Do not report a security vulnerability in an issue: follow the [security policy](SECURITY.md).

## Your data

TopoFlow has no accounts and no data server: your projects stay in your browser and are never sent anywhere. The publisher therefore has no access to them and cannot recover them for you, so export a copy regularly.

TopoFlow is developed by one person in their spare time. Every report is read, with no guarantee of a reply or of a deadline.

## Local setup

`start.sh` uses the local Node.js in `.runtime/` (not versioned) if it exists, otherwise the system Node.js, installs the dependencies if needed, then starts Vite:

```bash
cd TopoFlow
./start.sh
```

Requirements: **Node.js 22.13 or later** and npm.

```bash
cd TopoFlow
npm ci
npm run dev
```

Open the address shown by Vite, usually http://127.0.0.1:5173, followed by `/app/` for the application.

```bash
npm run build       # TypeScript check + production build in dist/
npm run preview     # serve the built version
npm run lint        # ESLint: React rules, accessibility and layer order
npm test            # model and export tests
npx playwright install chromium
npm run test:e2e    # real user flows in Chromium, starts Vite if needed
npm run format      # format the TypeScript sources (npm run format:check only checks)
```

The `dist/` folder can be served by any static host. No key, environment variable or server database is required. The editor performs **no network discovery, SNMP query or SSH connection**. Only an administration link explicitly opened by the user leads to a device.

## Usage

- **Add**: drag a device from the library onto the diagram, or click its "+" button to add it at the centre (a click on the device itself adds nothing). A zone is dragged onto the diagram the same way, or added with its own "+" button. The catalogue holds 34 types (including Internet box, Domain name, Solar panels, EV charger, Camera, Connected object and TV), drawn in a single set of pictograms. UPS units are added from the Racks workspace.
- **Cable**: drag between the points on the edges of two devices. Cables run on the lines of the grid: each connection point sits on the grid line nearest the middle of its side, and parallel cables are a whole square apart. The cable keeps the two points it was drawn between, the route going around devices between them; dropping an end on another point moves it there, and "Back to the automatic route" lets TopoFlow choose the facing sides again. Clicking a cable lets you choose the kind of link (Link, site-to-site VPN, radio link, or "Other" with a type of one's own such as MPLS, written on the cable until it has a label), label, bandwidth, colour, width and line style. The logical view does not tell cable types apart: every plain link takes one colour there, VPNs, radio links, Internet accesses and online services their own; the cable type (RJ45 copper, multimode or single-mode fibre, DAC / Twinax, AOC, SAS copper) belongs to the physical view, where each type has its colour. Dragging one of the two handles at the ends of the selected cable reconnects it elsewhere (the target point gets a green ring); the exact port is chosen in Racks. A cable connected to Internet is an access link: it has no type, and you choose the carrier and the bandwidth; its technology (Fibre by default, ADSL, Cable, 4G / 5G, Satellite, Dedicated line) is physical and chosen in the physical view. All three are written on the cable ("Fibre · Free · 1 Gbit/s"). The logical view draws every access in the "Internet access" colour; in the physical view the colour follows the technology: yellow for fibre like any fibre, blue for a dedicated line like Ethernet, and the "Internet access" colour for ADSL, cable, 4G / 5G and satellite. Older links to Internet are read as Fibre if they were Fibre, as Dedicated line otherwise. A cloud service connected to Internet has no access technology: this logical link is drawn as purple dots, like those of a domain name. A "Radio bridge" (library, Network) is one end of a point-to-point wireless link between buildings: two radio bridges are joined by a "Radio link", dashed pink, which the physical view draws as it is, without asking for a cable. A Wi-Fi device is not linked: the "Connected over Wi-Fi" option in its properties (PC, printer, phone, smartphone, tablet, camera, access control, connected object, TV, alarm, EV charger, NAS, server, access point used as a repeater) adds a Wi-Fi badge on the corner of its pictogram. Wi-Fi links from earlier projects stay in the file but are no longer drawn.
- **Overlap prevention**: a minimum margin of 32 units separates devices. A move that collides is blocked during the drag; additions and copies find a free spot nearby. Older overlapping projects are spaced out when loaded or imported, keeping locked positions. Two locked devices that already overlap cause an explicit import refusal.
- **Lock**: select the device, then "Lock position" in its properties. The padlock shows the fixed position. The lock stays active after saving and reloading or a JSON export and import. A locked device can be installed once in a rack, then stays fixed there. The lock applies to the mouse, the keyboard and alignment. Properties and connections stay editable. Copies are unlocked.
- **Organise**: Shift/Ctrl/⌘ + click to select several items; draw a rectangle on the background for an area selection. The panel offers alignment and spacing. The grid and snapping are independent.
- **Navigate**: scroll wheel to zoom, Space + drag or middle/right button to move the view. The buttons at the bottom left zoom and fit the view.
- **Document**: side panel with general information, ports, comments and notes. Fields are validated when leaving the field or with Enter.
- **Administration link**: an administration URL adds a small arrow on the corner of the pictogram. A click opens the page in a new tab. The link stays clickable in PDF and SVG exports; in PNG the arrow is visible but cannot be clicked.
- **VMs**: VM tab of a hypervisor. A VM's thumbnail shows its IP and VLAN. A hypervisor's dimensions are an even number of grid squares, so that its cables attach on a grid line. Click a VM to open its details. An attached VM stays off the physical diagram; select "Show on diagram" in its Hypervisor field to detach it.
- **Zones**: visual backgrounds with a name, colour and dimensions, in whole grid squares: a new zone (576 × 352) lands on the grid, a typed size is rounded to the nearest multiple of 32 (128 × 128 minimum, the name is shortened if needed), and moving follows snapping like devices. Moving a zone moves the devices standing in it only when its option says so, and a zone is never an obstacle. A zone can be locked. Deleting a zone keeps the devices.
- **Logos**: "Import a logo" button in the object's properties, next to "Assigned logo" (click or drag and drop, one or several images at once; a single image is immediately assigned to the object); PNG, SVG or JPG, 2 MB maximum each. Images are normalised to PNG up to 256 px. SVG files are sanitised then rasterised and never inserted as HTML. In the properties, "Assigned logo" shows "My logos" (including those imported in other projects of this browser, with deletion) then the default logos; deleting a logo is always confirmed. Typing a manufacturer (or the carrier of a box, or the provider of a service) automatically picks the matching logo if there is one, among imported then default logos (exact name, key or usual variant: UniFi → Ubiquiti, Hewlett-Packard → HP…); a logo picked by hand is never replaced. Logos are shown with rounded corners. WebP logos imported earlier are still displayed.
- **Services and applications**: firewalls, routers, switches, access points, servers, hypervisors, VMs, NAS (TrueNAS…) and SAN list their services or applications (OpenVPN, WireGuard, Nextcloud…), each with an optional logo, picked automatically from the service name if there is one (Nextcloud, Docker, Proxmox…); a logo picked by hand is kept. They appear as badges at the bottom of the card, all of them with their whole name: the card widens as needed (the SVG export keeps a "+N" badge for those that do not fit).
- **Internet box**: a box supplied by the carrier (router, modem and Wi-Fi). You enter the **carrier** and the **model** instead of the manufacturer and model; the carrier picks the matching logo if there is one (Free, Orange…), unless another logo was picked by hand. Its only address is its **public IP** (IPv4 or IPv6), shown on its card; its LAN side is not documented, so it has no interfaces and no row in the addressing plan. A router that is really a box is converted with "Replace with another type", losing nothing.
- **Domain name**: an object under "Sites and services" named after the domain (example.com), with its registrar (automatic logo), its DNS host and its expiry date, shown at the bottom of the card (orange under 30 days, red once past). It is connected to the services using it by a logical link in purple dots.
- **Free object**: in the library ("Other" section), a generic device for anything missing from the list. You name it and give it a "Displayed type" (Air conditioning, 3D printer…) that replaces "Free object" on the card, in racks, plans, addressing and search, and you can give it a logo, ports, an IP and a VLAN like any device.
- **Presentation mode**: the header button switches to full screen and keeps only the diagram, read-only (moving and zooming remain possible). A click on a device shows its details (addresses, services, notes). Escape or "Leave presentation" brings the interface back. In the Racks workspace, presentation shows the rack in 3D (no WebGL or extra library): drag to rotate, scroll wheel or buttons to zoom, Front, 3/4, Side and Rear views, arrows to move between racks. Ports are drawn at their real size (RJ45 11.7 × 10.2 mm, SFP cages 13.7 × 8.6 mm, QSFP 18.4 mm, at the pitch of a real switch). Each front panel is laid out like real hardware (brand logo and name on the left, drive bays for servers and storage, a screen for a UPS, ports on the right, with no overlap) and patch cords are drawn in 3D as in a tidy rack. A short cord between two nearby ports (a panel and the switch below) leaves its plug, curves in front of the panels and goes straight into the other port, without passing under it or in front of neighbouring plugs. A long cord follows the port to the nearest vertical cable guide, runs up or down the rack, then reaches the other port, each in its own lane. A cord to a device outside the rack follows the cable guide to the nearest roof or floor cable entry, where a label shows its destination ("→ Floor switch · port 1"). A link to a port that a device in the rack no longer has is not drawn. Cords keep the speed colour code of the Racks workspace (yellow 100M, green 1G, cyan 2.5/5G, purple 10G, pink 25G, orange 40G) in the matte tones of real cords, with fibre dashed, recalled in a legend, with a soft shadow on the panels and a slight sag on horizontal runs. Each connected port has its link light on, flickering at its own pace like network activity (drive bay lights blink more slowly; CSS animation, paused during rotation and turned off if the system asks for reduced motion). Cords fade when seen from the rear, stand out with the selected device and show both their ends on hover ("Cables" button to hide them). A click on a device highlights it and opens its details. "2D view" goes back to the flat faces. In the Floor plans workspace, presentation also shows the plan in 3D: the plan background on the floor, walls raised to 2.50 m with their thickness to scale ("Low walls" lowers them to 0.90 m to see inside rooms), room surfaces, racks at their real size with their devices on the front, and one label per placed device, always readable. Top, 3/4 and Low angle views; drag to rotate, Shift + drag (or right click) or two fingers on a trackpad to move, scroll wheel or a pinch to zoom, arrows to change floor. An imported PDF background without a preview does not appear in 3D. Each device is drawn at its size: its height in U, a 19" panel with its mounting ears and a depth set in its panel in the Racks workspace ("Depth (mm)"; empty, the usual value for the type: 120 mm for a patch panel, 300 mm for a switch, 700 mm for a server…). The cabinet depth is chosen next to its capacity (450 to 1,200 mm; "Auto": 600 mm up to 15U, 800 mm beyond). A device deeper than the cabinet is drawn 60 mm before the back, and the panel says so. The rear shows the fans and power supplies of servers, the mains inlet of network devices and the sockets of UPS units.
- **Projects**: "My projects" to create and reopen a project, or import a JSON into a new copy without overwriting the original. On an empty diagram, the "Import a project" button is offered straight away. Each saved project, except the open one, can be deleted there after confirmation. "Delete all data" deletes all TopoFlow projects, imported logos and preferences saved in this browser (the rest of the browser is not touched), then opens a blank project. TopoFlow data is not stored in cookies: it is in the site's storage (IndexedDB and local storage), specific to each address.
- **Export**: PNG up to 2×, A3 PDF, vector SVG, re-importable JSON (an imported copy of a default logo is replaced by a reference there: only personal logos are embedded). The export includes every visible item of the project, even off screen, without panels, handles or the grid.
- **Networks and interfaces**: a logical link between two routing devices (firewall, router) shows the network they share ("10.0.0.0/30"). "Show interfaces" in the display menu writes the interface and host address at each end ("WAN .2").
- **Legend**: "Show the legend" in the display menu lists, in the top left corner of the diagram, the kinds of link drawn in the view shown (in the logical view links, VPN, radio links, Internet accesses and online services; in the physical view cable types) in their colour and line style, the same as the legend of the title block in exports, then the VLANs of the devices shown with their name and network (logical view only; the title block of PNG and PDF exports lists them too, without their network in the customer version).
- **Trunks**: a logical link carrying several VLANs that both its ends have (from the port when the link names one with VLANs, else from the device) reads "Trunk" on the diagram; one VLAN makes it an access link. The cable's panel shows the VLANs carried and lets the mode be set by hand (Automatic, Trunk, Access).
- **Inventory import**: "More actions" > "Import an inventory (CSV)". Columns are recognised in French and English, separated by semicolons, commas or tabs. A preview lists what will be added and the lines skipped, and why. Sites are created when needed; an unknown type becomes a free object.
- **Customer version**: switch of the export window, for diagrams. It leaves out IP and MAC addresses, serial numbers, notes, descriptions, administration links, firmware and SSIDs. VLANs, models, zone names and cable labels stay, as the export window says when the option is ticked: check your free text before sending. The Excel addressing plan has no customer version.
- **Version history**: "My projects" > "History". A version is kept at most every 30 minutes (20 at most, the oldest dropped first when they get heavy), in this browser only. It shows what changed since each one and can restore it.
- **Search and filter**: Ctrl/⌘ K opens quick search (name, IP or type); Enter centres and selects the device. The toolbar filters hide types (checklist) or sites and highlight a VLAN by dimming the rest, without changing the project. The "More" menu groups duplication, deletion, alignment, distribution, grid and snapping.
- **Title block and legend**: two options of the export window, saved with the project. "Add the title and date" adds a title, date, version and author under PNG and PDF exports; "Add the legend", on by default, adds the devices and links shown, with or without the title.
- **View exported**: in Topology, the export window chooses the logical view, the physical view or both. A view that is not shown is put on screen for its capture, then the one shown comes back; "Both" makes a PDF of two pages (PNG and SVG keep one view).
- **Shortcuts**: Ctrl/⌘ K search; Ctrl/⌘ Z undo; Ctrl/⌘ Shift Z or Ctrl/⌘ Y redo; Ctrl/⌘ D duplicate; Delete remove; Ctrl/⌘ S save. They do not intercept typing in fields, except Ctrl/⌘ S.

## Zoom and dimensions

A new device is 256 wide (8 squares of the 32 grid) and its height follows its content: 2 squares (64) for the header alone (the model, if given, then sits on the right of the header's second line), 3 squares (96) with the IP address or VLAN (the model moves to the bottom right if there is no VLAN), 4 squares (128) with services. Placed on the grid, its top and bottom connection points land on the lines; so do the side ones at 2 and 4 squares, and half a square off at 3 squares. The Internet cloud and the sites keep 256 × 128. A height entered in "Size on the diagram" replaces the automatic height; "Reset to default" restores it. Existing devices keep their size (210 × 88 for those that had none), so that existing diagrams do not move.

On each card, every item has a fixed place: the header (pictogram, name and type) at the top left, the manufacturer's logo at the top right, the IP address at the bottom left, the VLAN at the bottom right (even alone) and the services on the row just above. The free space is between the header and the services. For a typed height, if the content no longer fits, the card grows downwards to the next grid square, without moving its top edge.

New diagrams start at 75%. The percentage next to the canvas controls can be edited (15 to 200%) and follows the buttons and the wheel. Fitting is capped at 100%, so a small diagram is shown at its real size rather than enlarged. The chosen zoom is saved with the project.

The properties let you set the width and height of devices outside racks. Their display, connection points, routing and exports follow these dimensions. In a rack, the width follows the chassis and the height exactly follows the number of U occupied, with a small gap between devices.

## Library and replacement

The library organises types into collapsible categories. Search ignores accents and shows results even in collapsed categories. The toolbar button fully hides or shows the panel.

To change a device's type, use the **Type** field of its properties: identifier, position, lock, ports, links and documentation are kept. The **+** button and drag and drop always add a new item.

## Workspaces

The help (the "?" button of the rail) is a visual guide: for each workspace, a screenshot of the application with numbered markers and one short sentence per marker, then the keyboard shortcuts. The legal notice and the footer of the site recall that TopoFlow is only published at topoflow.fr. Reloading the page keeps the open tab, as well as the plan and rack shown (remembered for the browser tab; a new tab opens on Topology). A complete demo project that fills every workspace (two sites, VLANs, VPN, hypervisor and VMs, two patched racks, three plans with Wi-Fi access points, addressing) is provided in English in `examples/demo-en.json` and in French in `examples/demo-fr.json`: import it from "My projects" > "Import JSON". The project offers three coordinated views, **Topology**, **Racks** and **Floor plans**, as well as the **Addressing** workspace. The three views share the same device inventory, with one unique identifier per device, so a change of name, type or properties applies to all views. U assignments and plan locations are separate view data. Projects that had no plans load with an empty Floor plans workspace.

- **Topology** keeps the diagram editor and its connections. Racks and patch panels do not appear there: they are created in the Racks workspace.
- **Logical and physical views** of the topology: the logical view is the diagram you draw (who talks to whom: addresses, VLANs, services). The physical view is built from the data: equipment framed by site (with its address), room and rack, from the top unit down, with its model and place, one line per real cable named after its type and ports ("RJ45 · Gi0/24 ↔ 2"), and Internet above the sites with each carrier's line. Logical cards show addresses with their prefix (192.168.10.1/24). It cannot be arranged by hand. A wired link with no cable behind it shows as a dotted line; three identical cables or more between two devices are drawn as one bundle. Both are available in presentation mode.
- **Patch panels**: each port has a front and a rear, each taking one cable. A cable to a device outside a rack or to another panel goes to the rear, a device of a rack to the front. Paths are followed through panels, in the tooltip of a port and to tell that a logical link is really cabled.
- **Racks** lets you create several racks from 1 to 52U, set their capacity and mount rackable devices by drag and drop. Units are numbered from the bottom up. "Install" (equipment out of the racks) and "Add to a rack" ask where: the rack and the place, chosen from the free places listed from the top down ("U24 · at the top" … "U1 · at the bottom"); nothing is chosen beforehand, and a full rack offers no place. The height in U can be set on each device; overlaps and overflows are refused, and a device can be dragged to another unit or another rack. The inventory also shows devices created in Topology.
- **Floor plans** accepts PNG, JPG and PDF backgrounds (12 MB maximum), drawing walls by successive clicks and placing the project's devices and racks. The project's Wi-Fi access points are also placed on the plan (the + button of the "Wi-Fi access points" section creates one), as a round marker. The plan bar keeps the drawing tools; its "Display" menu (eye) turns on or off the dimensions and areas, the camera fields and the Wi-Fi coverage, and the ruler opens the scale (typed in pixels per metre, or measured by clicking the two ends of a known distance). "Wi-Fi coverage" shows the estimated coverage at 2.4, 5 or 6 GHz, from green (strong, −50 dBm) to pale pink (weak, −85 dBm), with its legend; it also appears on the floor of the 3D view ("Wi-Fi" button). It is an estimate, not a measurement: free-space loss at 1 m then a log-distance model (exponent 3, furnished office), and a loss per wall crossed that depends on its thickness (about 4 dB for a 7 cm partition and 8 dB for 20 cm at 2.4 GHz, ×1.5 at 5 GHz, ×1.7 at 6 GHz). A click on an access point or a camera, on the plan or in the list, opens its settings at the top of the side panel (the same as in the Topology properties). An access point's transmit power is set there (20 dBm at 2.4 GHz and 23 dBm at 5 and 6 GHz by default). You can also enter the coverage area announced by the manufacturer (for example 250 m²): it then replaces the power, the map is calibrated to reach −67 dBm (good coverage) at the edge of a disc of that area with no walls, and this disc is drawn in dashed blue with its area, walls then reducing the real coverage. Access points and cameras have a "Mounting": on the ceiling (default for an access point) or on the wall (default for a camera). A wall-mounted device dropped less than 1.5 m from a wall snaps onto it, on the side where it was released, and a camera that would face the wall is turned back towards the room. In 3D they are drawn at their height (under the ceiling, or at 2.20 m on the wall) with a plumb line to the floor, and coverage takes this height into account. Cameras are placed the same way ("Cameras" section, + button), as a square body whose lens shows the direction. Their field of view is drawn as an orange cone, stopped by walls, and is also visible on the floor of the 3D view ("Camera fields" box to hide it). The arrows above a camera turn it by 15°; the direction (0° = towards the top of the plan), the angle of view (90° by default) and the range (10 m by default) are set in its properties. Wall outlets are put from the side panel, under the access points and cameras: the + of "Power sockets" or "Network sockets" puts one at each click (pressed again, it stops), each on the face of the nearest wall, however far the click (an outlet does not stand in the air; a plan without walls takes none), facing the room, labelled in sequence across the project (P01, P02… for power, R01… for network) on a tag towards the room. A click opens its settings: label, kind, number of sockets in the block (shown "P01 ×2") and, for a power socket, "On a UPS" (drawn in orange). The side panel lists them by kind; a row opens its settings. They are dragged to move them, belong to the plan alone (not to the inventory, the racks or the topology) and show in the 3D view of the presentation with their label, at socket height. Each plan keeps its building, floor/zone and site information, to prepare a multi-building and multi-site organisation.
- **Addressing** is an addressing plan of its own, independent of the diagram: someone can write one without drawing a topology. Its lines (host name, description, type, OS, IP / mask, VLAN, DNS, MAC, location) and its VLANs are typed there, or copied by "Import from the topology": one line per device with an address (one per interface of a firewall or router, with its location from the site and rack), and the VLANs the diagram carries, with the network most of their lines are in and the SSIDs of their access points. An import never overwrites: a device already imported is not copied again, and the plan and the diagram then live their own lives. In pages: "VLAN" is the overview, one row per VLAN with its name, description, network address, range start and end, gateway, broadcast, mask, available hosts (worked out from the network address) and number of addresses; its number opens its page. A VLAN's page gives that heading with its DNS servers and SSIDs; its reserved addresses (the lines in that VLAN, which "Add an address" extends; their DNS are the VLAN's unless a line has its own); and its unreserved addresses, the DHCP range only (start, end and how many addresses it gives), as clients change. A line is in the VLAN it names, else in the VLAN whose network holds its address. The gateway is typed, or else the address a router or firewall line has in the VLAN. "Out of any VLAN" lists the lines in no VLAN (WAN links…), and "All addresses" every line with its VLAN and its checks: malformed address or mask, the same address twice, an address outside its VLAN's network. Any VLAN can be removed; its lines stay. The Excel export has the same sheets.

Plans and rack assignments are saved in the same JSON project and in the local save. Deleting a device cleans up its placements. Deleting a rack frees its devices without deleting their records or connections.

## Sites and WAN links

- Add several **Sites** from "Sites and services". Each site is a connectable summary block, presented like Internet with its pictogram and name centred, with an address and a list of assigned devices. The "Assigned site" choice is independent of graphic zones; "Shared / off-site" suits common services.
- Connect the sites, or their routers/firewalls, then choose the **Link type**: a cable type or site-to-site VPN. VPN is offered by default between two sites, Ethernet elsewhere.
- Enter the carrier, bandwidth and a label. The VPN has a dashed line and shows its type on the cable; a link can also be dotted. Internet takes the shape of a cloud (globe and name; it has no carrier, offer or logo, which are documented on each access link) and SaaS services a dotted frame. The "Carrier fiber / WAN" block is no longer offered in the library: projects containing one still show it (rounded shape), and carrier access is now documented on the link. These styles carry over to exports.
- Renaming a site keeps the assignments. Deleting it keeps its devices and only removes their assignment and the links to the deleted block. Duplicating a site together with its devices assigns the copies to the new site.
- No real traffic, VPN or carrier link is configured: these items document the network.

## Architecture

```text
src/
  main.tsx       entry point, global style sheets
  app/           shell: App, Editor (coordination), workspace rail, header, new project,
                 preferences (theme, read mode), keyboard shortcuts, export window
  domain/        business logic without React or the DOM: model/ (Zod schemas, creation, import
                 checks, operations, naming), placement, routing, racks, plans, hypervisors, catalogue
  features/
    topology/    React Flow canvas, nodes, cables, library, inspector, device-properties/, SVG/PNG/PDF export
    racks/       Racks workspace: list, rack face (RackBoard), rack properties, 3D view
    plans/       Floor plans workspace: drawing, PNG/JPG/PDF backgrounds, inventory, Wi-Fi access points and
                 cameras, Wi-Fi coverage, camera fields, 3D view
    addressing/  Addressing workspace and its Excel export
    workspace/   per-workspace JSON import/export and captures of the Racks and Floor plans workspaces
  shared/
    ui/          generic components: Modal, Fields, NetworkSymbol, icons, language, help, legal notice
    logos/       logo library and image normalisation
    lib/         file download, single pdf.js setup, PDF images, Excel writer
  persistence/   IndexedDB repository (only access point to storage), project file
  state/         project state, history, deferred save
  i18n/          English translation (the French texts in the code are the keys)
  styles/        the CSS, one file per part: base (themes), components, app-shell,
                 then topology, racks, plans, addressing, motion (loaded in this order)
tests/
  unit/          Vitest: model, placement, routing, racks, plans, sites, hypervisors
  e2e/           Playwright: interactions and downloads in Chromium
  fixtures/      demo project shared by the tests
public/
  logos/brands/  brand logos offered by default in the library (see below)
  logos/topoflow/ TopoFlow logo (header, loading screen, favicon)
docs/logo/       high-definition TopoFlow logo, not loaded by the application
```

Imports are relative: there is no path alias.

`Project` holds the devices, connections, physical links, containers, icons, rack assignments, plans and a view. `Device` carries the properties and the `Port`s. A connection references two device identifiers and, optionally, their ports. `hostId` expresses that a VM is hosted. Coordinates are only in `view.positions`; devices do not depend on React Flow. The central catalogue (`domain/catalog.ts`) lets you add a type with its label, colour and category; its icon is declared in `shared/ui/deviceIcons.ts`.

React Flow is isolated in the canvas layer. `domain/layout.ts` applies placement constraints to changes and imports. `domain/routing/` is an engine independent of the DOM and React Flow, shared by the editor and exports. Cables are routed together (`routeConnections`): facing sides chosen automatically, four connection points per device (side middles), shortest cables first, penalising segments already used (except the shared trunk of a common point) and crossings, then parallel lanes for segments still shared. Each route looks for an orthogonal path along obstacle boundaries with A*, trying simple shapes first (one or two bends). Obstacles are dilated by one grid square (32 units, routes then follow the grid lines), or by 16 units when space is short, corners are rounded by 6 units, and the result is checked against all devices. Zones and hosted VMs are not visual obstacles. `repository` centralises IndexedDB and could be replaced by an HTTP repository without adding network calls to business components. The JSON carries a schema version; Zod and referential checks validate an import before replacing the state.

Automatic saving uses **IndexedDB**, after 450 ms of inactivity, with serialised writes. Every project is validated before it is stored; a change that could not be reloaded is refused and the project returns to its last saved version. The history keeps 60 states in memory and is not shared between projects.

### Default logos

The logos provided with TopoFlow (Ubiquiti, Netgear, HP, Free, Orange, Proxmox, TrueNAS, Raspberry Pi, Docker, Nextcloud, Nginx Proxy Manager, OpenVPN, WireGuard, Vaultwarden, Docmost, Infomaniak, Tuta, ChatGPT, Claude, Copilot, DeepSeek, Mistral AI and TopoFlow) are PNG files of 256 px at most in `public/logos/brands/`, registered in `src/shared/logos/defaultLogos.ts`. A device referencing a former default logo that was removed returns to its type icon. System pictograms (firewall, switch, router, etc.) are drawn in `src/shared/ui/deviceIcons.ts`. Logos imported from the application stay in the browser's local storage and are never sent to the server.

### Structural choices

- React + TypeScript + Vite: standalone application, strict typing and static build.
- [React Flow](https://reactflow.dev/) (`@xyflow/react`, MIT): moves, selection, zoom, custom handles and connections. [Maintenance and releases](https://reactflow.dev/whats-new).
- Zod: validation of projects.
- IndexedDB through `idb`: local projects and logos with no account or server.
- Lucide: consistent interface icons. The TopoFlow logo is included as a transparent PNG in the header, the loading screen and as the favicon.
- jsPDF: real downloadable PDF files. html-to-image: captures of the diagram, racks and plans for PNG and PDF. A dedicated SVG for the vector export.
- Installable application (PWA): `public/manifest.webmanifest`, icons in `public/icons/`. The service worker (`pwa/service-worker.js`, written to `dist/sw.js` by the build with the list of all files to keep) allows offline use; it is only registered by the production build. A newly deployed version is downloaded in the background and offered by an "Update" banner.

## Known limits

- **Saving to a file**: in Chrome and Edge, a project can be tied to a file on the computer ("Save as…" button in the header or Ctrl / ⌘ S, which ask where to save); it is then written automatically, and "Open a file" brings it back. A click on "Saved" shows the file and lets you change it. Placed in a Nextcloud or Drive folder or on a network share, it follows that folder's backup. TopoFlow checks the file before writing: if another computer or program has changed it, it asks which version to keep, and the other one goes to the history. Firefox and Safari stay on the JSON export.
- **Storage specific to this browser and this origin**. A local version and a hosted version each have their own projects. Clearing browser data deletes them, so export a JSON regularly. Two tabs of the same browser showing the same project follow each other; if both change it at the same time, TopoFlow asks which version to keep. No accounts, data sharing, synchronisation between devices or collaboration.
- Orthogonal routing that avoids devices, including the source and target devices. Routes are recalculated during moves. Connection sides are chosen automatically from the target's position (below: from the bottom; to the right: from the right). Each device has four connection points, at the middle of its sides, and a point can take several cables, which then form a shared trunk up to that point. Elsewhere, two cables never share a segment (parallel lanes in a shared corridor). Crossings are avoided as far as possible, with no guarantee on a very dense diagram. Physical ports are chosen in the cable's details, without drawing each port on the node. A double click on a cable adds a waypoint; a route made by hand may cross devices. In a pathological case exceeding the search limit, no crossing route is drawn: a message asks you to spread the devices out, and graphic exports are blocked until resolved. A label is moved, shortened or hidden if there is no free space nearby; its full value stays available in the properties and the JSON.
- Port states are documentation only. The editor infers no operational availability or "online" state.
- Zones are simple geometric groupings, with no persistent nested hierarchy. Hosted VMs are available in the details, outside the export of the physical view.
- The PDF contains a high-resolution image of the diagram on one A3 page; SVG is the vector export. Excessively long names are shortened graphically; the JSON keeps the full fields.
- PNG limited to 12,000 px per side and 32 megapixels to control memory. For large topologies, prefer SVG. JSON import limited to 25 MB; validation limits: 1,000 devices, 4,000 connections, 100 zones, 100 logos and 256 ports per device. These caps are not a performance guarantee.
- Original images are not kept after normalisation. Deleting a logo removes it from the current project and the shared library; other projects keep their embedded copy.
- The interface adapts to small screens, but precision work is recommended on a computer. Automated tests run in Chromium; the main flows were also checked in Firefox. Safari and Edge still need checking.
- Undo and redo are limited to the session; earlier versions stay in this browser only and do not replace an export. Neither an authentication model nor a backend is implemented in this version.

## Licences

The TopoFlow code is published under the [Elastic License 2.0](LICENSE) (SPDX `Elastic-2.0`). It is not an open source licence as defined by the OSI.

The "TopoFlow" name, its logo and the topoflow.fr address are not covered by this licence and remain reserved. A modified copy must use another name and another logo. The high-definition logo is in `docs/logo/`.

The brand logos provided in `public/logos/brands/` belong to their respective owners. They only serve to identify devices or services in network documentation and are not covered by the TopoFlow licence. Their presence implies no partnership with or endorsement by these brands. Any owner who does not want their logo in TopoFlow can write to contact@topoflow.fr: it will be removed.

Dependencies remain under their respective licences. React Flow, React, Vite, Zod, idb and DOMPurify use permissive licences; Lucide uses ISC and the Inter font is under the SIL OFL. Imported logos are supplied by the user.

## Placement and cabling checks

The tests cover additions and duplications, locks, zones, the 16 combinations of connection sides, minimum margins, negative positions and a plan of 100 devices. In Chromium, the SVG paths actually displayed are sampled to check that they do not cross devices; the tests also check that locks persist and that exported paths match.

## Language and project names

The header flag opens the language choice (Français or English); the sun / moon button switches between light and dark themes (on the first visit, the system's theme). On the first visit, the language is the browser's (French, otherwise English). The preference is stored locally and applies to the library, properties, help, commands and messages. Project data (names, notes, identifiers, link values) is not translated or changed by switching language.

Names entered when creating or renaming a project accept 1 to 40 characters: `A–Z`, `a–z`, `0–9`, `-` and `_`. Spaces and accents are refused with an explicit message. The initial name is `nouveau-projet`. Older projects and imports keep their existing name for compatibility.
