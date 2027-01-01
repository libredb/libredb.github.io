/**
 * Distribution channels for /deploy.
 *
 * SOURCE OF TRUTH: libredb-studio → distribution/channels.yaml (the "visibility
 * matrix"), rendered for humans in distribution/CHANNELS.md. That file is generated;
 * this one is transcribed from it.
 *
 * RULE: only `status: live` channels appear here. A channel that is `pending`
 * (submitted, not yet listed) or `deprecated` must never be shown — the page
 * would be promising an install that does not exist yet. Transcribed from commit
 * a96c20d66 of 2027-01-01, where channels.yaml holds 78 channels: 66 live,
 * 11 pending, 1 deprecated. The 66 live ones are all present.
 *
 * When channels.yaml changes, re-transcribe rather than adding by hand — the
 * scorecard in distribution/CHANNELS.md is the number to reconcile against.
 */
export type ChannelCategory =
  | 'registries-releases'
  | 'containers'
  | 'kubernetes-operators'
  | 'package-managers'
  | 'os-desktop'
  | 'paas-catalogs'
  | 'deploy-recipes'
  | 'cloud-marketplaces';

export type Platform = 'Linux' | 'macOS' | 'Windows' | 'Container' | 'Kubernetes' | 'Cloud';

export interface Channel {
  /** matches the `id` in channels.yaml */
  id: string;
  name: string;
  category: ChannelCategory;
  platforms: Platform[];
  url: string;
  /** the literal command, where the channel has one */
  command?: string;
  /** one line on what this channel actually gives you */
  note?: string;
  /** true where release CI publishes it on every release */
  automated: boolean;
}

export interface CategoryMeta {
  id: ChannelCategory;
  title: string;
  tagline: string;
}

export const channelCategories: CategoryMeta[] = [
  {
    id: 'registries-releases',
    title: 'Registries & releases',
    tagline: 'The published artifacts every other channel is built from.',
  },
  {
    id: 'containers',
    title: 'Containers',
    tagline: 'One image, the fastest path from nothing to a running Studio.',
  },
  {
    id: 'kubernetes-operators',
    title: 'Kubernetes',
    tagline: 'The published Helm chart and operator, on any cluster — including a certified partner listing.',
  },
  {
    id: 'package-managers',
    title: 'Package managers',
    tagline: 'Install on your own machine with the manager you already use.',
  },
  {
    id: 'os-desktop',
    title: 'OS & desktop packages',
    tagline: 'A desktop application and native Linux packages, from the release assets.',
  },
  {
    id: 'paas-catalogs',
    title: 'PaaS catalogs',
    tagline: 'Listed in the catalog of a platform you already run — self-hosted or managed.',
  },
  {
    id: 'deploy-recipes',
    title: 'Deploy recipes',
    tagline: 'A file or an add-on we keep, which a platform or a tool reads to run Studio for you.',
  },
  {
    id: 'cloud-marketplaces',
    title: 'Cloud marketplaces',
    tagline: 'Provisioned from a cloud provider’s own marketplace.',
  },
];

export const channels: Channel[] = [
  // --- registries & releases (2 live) ---
  {
    id: 'github-release',
    name: 'GitHub Releases',
    category: 'registries-releases',
    platforms: ['Linux', 'macOS', 'Windows'],
    url: 'https://github.com/libredb/libredb-studio/releases',
    note: 'Standalone tarballs plus the .deb, .rpm and snap assets every other channel repackages.',
    automated: true,
  },
  {
    id: 'npm',
    name: 'npm — @libredb/studio',
    category: 'registries-releases',
    platforms: ['Linux', 'macOS', 'Windows'],
    url: 'https://www.npmjs.com/package/@libredb/studio',
    command: 'npx @libredb/studio',
    note: 'No Docker needed. Node 24+; downloads the release server archive. Also the package you embed in your own product.',
    automated: true,
  },

  // --- containers (3 live) ---
  {
    id: 'docker-ghcr',
    name: 'Docker image — GHCR',
    category: 'containers',
    platforms: ['Container'],
    url: 'https://github.com/libredb/libredb-studio/pkgs/container/libredb-studio',
    command: 'docker run -p 3000:3000 ghcr.io/libredb/libredb-studio:latest',
    note: 'The canonical image. Zero-config: the admin password is printed to the log on first run.',
    automated: true,
  },
  {
    id: 'docker-hub-mirror',
    name: 'Docker Hub mirror',
    category: 'containers',
    platforms: ['Container'],
    url: 'https://hub.docker.com/r/libredb/libredb-studio',
    command: 'docker run -p 3000:3000 libredb/libredb-studio',
    note: 'A mirror for discoverability. GHCR above is the canonical registry.',
    automated: true,
  },
  {
    id: 'trueforge-containerforge',
    name: 'TrueForge ContainerForge image',
    category: 'containers',
    platforms: ['Container'],
    url: 'https://github.com/trueforge-org/containerforge/pkgs/container/libredb-studio',
    note: 'An image TrueForge builds itself from the Linux tarball of our release. Not a mirror of ours: it runs without root and keeps its data under /config.',
    automated: false,
  },

  // --- kubernetes (5 live) ---
  {
    id: 'helm',
    name: 'Helm chart',
    category: 'kubernetes-operators',
    platforms: ['Kubernetes'],
    url: 'https://artifacthub.io/packages/helm/libredb-studio/libredb-studio',
    command: 'helm install libredb oci://ghcr.io/libredb/charts/libredb-studio',
    note: 'Published to the libredb.org repo, GHCR as OCI, and ArtifactHub. First-run credentials are printed to the pod log.',
    automated: true,
  },
  {
    id: 'rancher-partner',
    name: 'Rancher Partner Charts',
    category: 'kubernetes-operators',
    platforms: ['Kubernetes'],
    url: 'https://www.suse.com/pcsc/viewVersionPage?versionID=26969',
    note: 'A certified chart in Rancher Partner Charts, with a SUSE Partner Certification listing.',
    automated: false,
  },
  {
    id: 'operatorhub-community',
    name: 'OperatorHub / OpenShift community operators',
    category: 'kubernetes-operators',
    platforms: ['Kubernetes'],
    url: 'https://operatorhub.io/operator/libredb-studio-operator',
    note: 'The operator in the community catalogs of operatorhub.io and the OpenShift console. Community, not Red Hat certified, so the console lists it under Community.',
    automated: false,
  },
  {
    id: 'zopdev-helm-charts',
    name: 'ZopDev Helm Charts',
    category: 'kubernetes-operators',
    platforms: ['Kubernetes'],
    url: 'https://helm.zop.dev',
    note: 'A chart of its own in the ZopDev repository, served from helm.zop.dev. Not a copy of the libredb.org chart.',
    automated: false,
  },
  {
    id: 'truecharts',
    name: 'TrueCharts',
    category: 'kubernetes-operators',
    platforms: ['Kubernetes'],
    url: 'https://truecharts.org/charts/stable/libredb-studio/',
    note: 'A chart of its own in the stable train of TrueCharts, built on their common library. Not a copy of the libredb.org chart.',
    automated: false,
  },

  // --- package managers (7 live) ---
  {
    id: 'homebrew',
    name: 'Homebrew tap',
    category: 'package-managers',
    platforms: ['macOS', 'Linux'],
    url: 'https://github.com/libredb/homebrew-tap',
    command: 'brew trust libredb/tap && brew install libredb/tap/libredb-studio',
    note: 'brew trust is required once on Homebrew 6+; run brew update first if the command is unknown.',
    automated: true,
  },
  {
    id: 'snap',
    name: 'Snap Store',
    category: 'package-managers',
    platforms: ['Linux'],
    url: 'https://snapcraft.io/libredb-studio',
    command: 'sudo snap install libredb-studio',
    note: 'Stable channel, amd64 and arm64. The admin password is printed to sudo snap logs libredb-studio.',
    automated: true,
  },
  {
    id: 'winget',
    name: 'winget',
    category: 'package-managers',
    platforms: ['Windows'],
    url: 'https://github.com/microsoft/winget-pkgs/tree/master/manifests/l/LibreDB/Studio',
    command: 'winget install LibreDB.Studio',
    note: 'Portable zip with a bundled Node.js runtime — then run libredb-studio.',
    automated: true,
  },
  {
    id: 'chocolatey',
    name: 'Chocolatey',
    category: 'package-managers',
    platforms: ['Windows'],
    url: 'https://community.chocolatey.org/packages/libredb-studio',
    command: 'choco install libredb-studio',
    note: 'The same standalone zip as winget, from the Chocolatey community repository.',
    automated: true,
  },
  {
    id: 'scoop',
    name: 'Scoop',
    category: 'package-managers',
    platforms: ['Windows'],
    url: 'https://github.com/ScoopInstaller/Extras/blob/master/bucket/libredb-studio.json',
    command: 'scoop install extras/libredb-studio',
    note: 'The same standalone zip, from the Scoop Extras bucket (scoop bucket add extras first). The bucket updates itself from each release.',
    automated: false,
  },
  {
    id: 'flatpark',
    name: 'FlatPark (Flatpak)',
    category: 'package-managers',
    platforms: ['Linux'],
    url: 'https://flatpark.org/',
    note: 'A signed Flatpak remote carrying org.libredb.Studio, repackaged from the official vendor build.',
    automated: false,
  },
  {
    id: 'omapak',
    name: 'Omapak (Flatpak)',
    category: 'package-managers',
    platforms: ['Linux'],
    url: 'https://omapak.org/apps/org.libredb.Studio',
    note: 'A third-party Flatpak remote carrying org.libredb.Studio. It wraps the desktop AppImage of a release.',
    automated: false,
  },

  // --- OS / desktop (4 live) ---
  {
    id: 'appimage',
    name: 'Desktop app — AppImage & .deb',
    category: 'os-desktop',
    platforms: ['Linux'],
    url: 'https://github.com/libredb/libredb-studio/releases/latest',
    note: 'A desktop wrapper shipped as release assets: AppImage and a GUI .deb, x64 and arm64.',
    automated: true,
  },
  {
    id: 'linux-deb-rpm',
    name: 'Linux .deb / .rpm',
    category: 'os-desktop',
    platforms: ['Linux'],
    url: 'https://github.com/libredb/libredb-studio/releases/latest',
    note: 'Native server packages, attached to every release.',
    automated: true,
  },
  {
    id: 'appimagehub',
    name: 'AppImageHub',
    category: 'os-desktop',
    platforms: ['Linux'],
    url: 'https://appimage.github.io/LibreDB_Studio/',
    note: 'The catalog AppImage Pool and Zap read. It resolves the latest release itself, so the listing follows every release without a submission.',
    automated: false,
  },
  {
    id: 'vscode-marketplace',
    name: 'VS Code extension',
    category: 'os-desktop',
    platforms: ['Linux', 'macOS', 'Windows'],
    url: 'https://marketplace.visualstudio.com/items?itemName=libredb.libredb-studio',
    note: 'Studio inside Visual Studio Code, from the Visual Studio Marketplace. The extension has a version line of its own, apart from Studio’s.',
    automated: false,
  },

  // --- PaaS catalogs (36 live) ---
  {
    id: 'railway-template',
    name: 'Railway',
    category: 'paas-catalogs',
    platforms: ['Cloud'],
    url: 'https://railway.com/deploy/libredb-studio',
    note: 'A one-click template in Railway’s own catalog.',
    automated: false,
  },
  {
    id: 'caprover-official',
    name: 'CapRover',
    category: 'paas-catalogs',
    platforms: ['Cloud'],
    url: 'https://github.com/caprover/one-click-apps',
    note: 'Listed in CapRover’s official one-click apps.',
    automated: false,
  },
  {
    id: 'caprover-autoconnect',
    name: 'CapRover auto-connect',
    category: 'paas-catalogs',
    platforms: ['Cloud'],
    url: 'https://github.com/caprover/one-click-apps',
    note: 'An opt-in second CapRover entry: a discovery companion reads the Docker socket and connects Studio to the databases CapRover runs. The plain entry stays socket-free.',
    automated: false,
  },
  {
    id: 'dokku-plugin',
    name: 'Dokku plugin',
    category: 'paas-catalogs',
    platforms: ['Cloud'],
    url: 'https://dokku.com/docs/community/plugins/',
    note: 'A community plugin, listed on Dokku’s community plugins page.',
    automated: false,
  },
  {
    id: 'dokploy',
    name: 'Dokploy',
    category: 'paas-catalogs',
    platforms: ['Cloud'],
    url: 'https://templates.dokploy.com',
    note: 'In the Dokploy template catalog.',
    automated: false,
  },
  {
    id: 'kubero',
    name: 'Kubero',
    category: 'paas-catalogs',
    platforms: ['Cloud'],
    url: 'https://www.kubero.dev/templates',
    note: 'In the Kubero template catalog.',
    automated: false,
  },
  {
    id: 'sealos',
    name: 'Sealos',
    category: 'paas-catalogs',
    platforms: ['Cloud'],
    url: 'https://sealos.io/products/app-store/libredb-studio',
    note: 'A template in the Sealos App Store.',
    automated: false,
  },
  {
    id: 'cosmos',
    name: 'Cosmos',
    category: 'paas-catalogs',
    platforms: ['Cloud'],
    url: 'https://github.com/azukaar/cosmos-servapps-official',
    note: 'A servapp in the Cosmos marketplace.',
    automated: false,
  },
  {
    id: 'railyard',
    name: 'Railyard',
    category: 'paas-catalogs',
    platforms: ['Cloud'],
    url: 'https://railyard.run/templates/libredb-studio',
    note: 'A template in the Railyard catalog. Railyard builds the Dockerfile from main at deploy time, so a deploy can carry commits no release has shipped yet.',
    automated: false,
  },
  {
    id: 'unraid-ca',
    name: 'Unraid Community Applications',
    category: 'paas-catalogs',
    platforms: ['Container'],
    url: 'https://ca.unraid.net/apps/libredb-studio-0a5x41a1cy1kay',
    note: 'Installable from Unraid’s Community Applications tab.',
    automated: false,
  },
  {
    id: 'truenas-scale',
    name: 'TrueNAS SCALE',
    category: 'paas-catalogs',
    platforms: ['Container'],
    url: 'https://apps.truenas.com/catalog/libredb-studio_community/',
    note: 'In the TrueNAS SCALE community apps catalog.',
    automated: false,
  },
  {
    id: 'casaos',
    name: 'CasaOS App Store',
    category: 'paas-catalogs',
    platforms: ['Container'],
    url: 'https://github.com/IceWhaleTech/CasaOS-AppStore',
    note: 'In the CasaOS App Store; installs a container on your own device.',
    automated: false,
  },
  {
    id: 'okxlin-appstore',
    name: '1Panel community app store',
    category: 'paas-catalogs',
    platforms: ['Container'],
    url: 'https://github.com/okxlin/appstore/tree/localApps/apps/libredb-studio',
    note: 'The community-maintained app store for 1Panel, bumped by the store’s own Renovate.',
    automated: false,
  },
  {
    id: 'portainer-templates-as93',
    name: 'Portainer templates (lissy93)',
    category: 'paas-catalogs',
    platforms: ['Container'],
    url: 'https://portainer-templates.as93.net',
    note: 'In the lissy93 Portainer templates aggregator, a third-party list rather than the official portainer/templates repository. It names the :latest image tag.',
    automated: false,
  },
  {
    id: 'yunohost',
    name: 'YunoHost',
    category: 'paas-catalogs',
    platforms: ['Linux'],
    url: 'https://apps.yunohost.org/app/libredb_studio',
    note: 'In the YunoHost app catalog. No container: it unpacks the standalone Linux tarball under systemd with its own Node 24.',
    automated: false,
  },
  {
    id: 'umbrel',
    name: 'Umbrel App Store',
    category: 'paas-catalogs',
    platforms: ['Container'],
    url: 'https://apps.umbrel.com/app/libredb-studio',
    note: 'In the official Umbrel App Store; installs on your own umbrelOS device.',
    automated: false,
  },
  {
    id: 'umbrel-community-store',
    name: 'LibreDB store for Umbrel',
    category: 'paas-catalogs',
    platforms: ['Container'],
    url: 'https://github.com/libredb/umbrel-app-store',
    note: 'A community app store you add to umbrelOS by its address. It is older than the listing in the official store.',
    automated: false,
  },
  {
    id: 'easypanel',
    name: 'Easypanel',
    category: 'paas-catalogs',
    platforms: ['Cloud'],
    url: 'https://easypanel.io/templates/libredb-studio',
    note: 'In the Easypanel template catalog.',
    automated: false,
  },
  {
    id: 'home-assistant',
    name: 'Home Assistant',
    category: 'paas-catalogs',
    platforms: ['Container'],
    url: 'https://github.com/libredb/home-assistant-apps',
    note: 'An app repository you add to Home Assistant by its address, so it is not in the built-in app store. Needs Home Assistant OS.',
    automated: false,
  },
  {
    id: 'runtipi-store',
    name: 'LibreDB store for Runtipi',
    category: 'paas-catalogs',
    platforms: ['Container'],
    url: 'https://github.com/libredb/runtipi-appstore',
    note: 'An app store you add to Runtipi by its address. The app is not in Runtipi’s own store.',
    automated: false,
  },
  {
    id: 'proxmox-community-scripts',
    name: 'Proxmox VE Helper-Scripts',
    category: 'paas-catalogs',
    platforms: ['Linux'],
    url: 'https://community-scripts.org/scripts/libredbstudio',
    note: 'A community script that creates a Debian container on Proxmox VE and installs the .deb of the latest release in it. No container image is pulled.',
    automated: false,
  },
  {
    id: 'proxmenux',
    name: 'ProxMenux',
    category: 'paas-catalogs',
    platforms: ['Container'],
    url: 'https://github.com/MacRimi/ProxMenux/blob/main/oci/catalog/apps/libredb-studio.json',
    note: 'In the OCI catalog of ProxMenux, which runs the Docker Hub image on Proxmox VE. ProxMenux still marks the entry as not validated.',
    automated: false,
  },
  {
    id: 'icestore',
    name: 'IceStore',
    category: 'paas-catalogs',
    platforms: ['Container'],
    url: 'https://icestore.app/app/libredb-studio/',
    note: 'A third-party app store for ZimaOS, CasaOS and Homeio, with a template of its own.',
    automated: false,
  },
  {
    id: 'homelabarr',
    name: 'HomelabARR CE',
    category: 'paas-catalogs',
    platforms: ['Container'],
    url: 'https://homelabarr.com/apps/libredb-studio',
    note: 'In the HomelabARR CE app store, added by its maintainer.',
    automated: false,
  },
  {
    id: 'fygoos',
    name: 'FygoOS App Center',
    category: 'paas-catalogs',
    platforms: ['Container'],
    url: 'https://www.reddit.com/r/FygoOS/comments/1yxwpd4/fygoos_update_notes_20261231',
    note: 'Announced in the FygoOS update notes of 31 December 2026, which the link opens. Who maintains the package and which version it installs are not published.',
    automated: false,
  },
  {
    id: 'hostim',
    name: 'Hostim',
    category: 'paas-catalogs',
    platforms: ['Cloud'],
    url: 'https://hostim.dev/docs/templates/libredb-studio/',
    note: 'A template Hostim keeps in its own catalog.',
    automated: false,
  },
  {
    id: 'weeny-cloud',
    name: 'Weeny Cloud',
    category: 'paas-catalogs',
    platforms: ['Cloud'],
    url: 'https://weeny.cloud/recipes/libredb-studio',
    note: 'A one-click app Weeny Cloud keeps itself, pinned to a release it has tested.',
    automated: false,
  },
  {
    id: 'pethost',
    name: 'Pethost',
    category: 'paas-catalogs',
    platforms: ['Cloud'],
    url: 'https://pethost.dev/templates/libredb-studio/',
    note: 'A template Pethost wrote for its own catalog, pinned to one release.',
    automated: false,
  },
  {
    id: 'levelrail',
    name: 'Levelrail',
    category: 'paas-catalogs',
    platforms: ['Cloud'],
    url: 'https://levelrail.com/templates/libredb-studio/',
    note: 'A template in the catalog that ships inside Levelrail, which marks it as listed, not verified.',
    automated: false,
  },
  {
    id: 'litepod',
    name: 'LitePod',
    category: 'paas-catalogs',
    platforms: ['Cloud'],
    url: 'https://templates.litepod.sh/t/libredb-studio',
    note: 'A template LitePod keeps in its own catalog.',
    automated: false,
  },
  {
    id: 'cloudgate',
    name: 'Cloudgate',
    category: 'paas-catalogs',
    platforms: ['Cloud'],
    url: 'https://cgt.octabyte.io/templates/libredb-studio',
    note: 'In Octabyte’s Cloudgate templates; installs on a server Cloudgate provides or on one you connect.',
    automated: false,
  },
  {
    id: 'noust',
    name: 'Noust',
    category: 'paas-catalogs',
    platforms: ['Cloud'],
    url: 'https://noust.dev/recipes#libredb-studio',
    note: 'A recipe that ships inside Noust and pins the image by its digest.',
    automated: false,
  },
  {
    id: 'xcloud',
    name: 'xCloud',
    category: 'paas-catalogs',
    platforms: ['Cloud'],
    url: 'https://xcloud.host/libredb-studio-hosting/',
    note: 'A one-click app xCloud keeps itself.',
    automated: false,
  },
  {
    id: 'nodion',
    name: 'Nodion',
    category: 'paas-catalogs',
    platforms: ['Cloud'],
    url: 'https://www.nodion.com/en/deploy/libredb-studio/',
    note: 'An application preset Nodion keeps itself.',
    automated: false,
  },
  {
    id: 'dawlify',
    name: 'Dawlify',
    category: 'paas-catalogs',
    platforms: ['Cloud'],
    url: 'https://dawlify.com/templates/libredb-studio',
    note: 'A template Dawlify keeps itself.',
    automated: false,
  },
  {
    id: 'zenith-hosting',
    name: 'Zenith Hosting',
    category: 'paas-catalogs',
    platforms: ['Cloud'],
    url: 'https://zenith.hosting/apps/libredb-studio',
    note: 'A managed instance Zenith Hosting sells. Its page names no Studio version.',
    automated: false,
  },

  // --- deploy recipes (5 live) ---
  {
    id: 'fly-io',
    name: 'Fly.io',
    category: 'deploy-recipes',
    platforms: ['Cloud'],
    url: 'https://github.com/libredb/libredb-studio/blob/main/fly.toml',
    note: 'A fly.toml in the repository — fly launch reads it.',
    automated: false,
  },
  {
    id: 'render',
    name: 'Render',
    category: 'deploy-recipes',
    platforms: ['Cloud'],
    url: 'https://github.com/libredb/libredb-studio/blob/main/render.yaml',
    note: 'A render.yaml Blueprint in the repository.',
    automated: false,
  },
  {
    id: 'koyeb-deploy-button',
    name: 'Koyeb',
    category: 'deploy-recipes',
    platforms: ['Cloud'],
    url: 'https://github.com/libredb/libredb-studio/tree/main/deploy/koyeb',
    note: 'A deploy button in the repository README. It prefills no password and no working secret: you set JWT_SECRET (32+ characters) in the deploy form, or the instance stops at boot; the admin password is generated on first run and printed to the Koyeb runtime log.',
    automated: false,
  },
  {
    id: 'ddev-addon',
    name: 'DDEV add-on',
    category: 'deploy-recipes',
    platforms: ['Container'],
    url: 'https://addons.ddev.com/addons/libredb/ddev-libredb-studio',
    command: 'ddev add-on get libredb/ddev-libredb-studio',
    note: 'Adds Studio to a DDEV project, already connected to the project’s MySQL, MariaDB or PostgreSQL. Run ddev restart after it.',
    automated: false,
  },
  {
    id: 'devcontainer-feature',
    name: 'Dev Container Feature',
    category: 'deploy-recipes',
    platforms: ['Container'],
    url: 'https://github.com/libredb/devcontainer-features/tree/main/src/libredb-studio',
    note: 'One line in devcontainer.json: ghcr.io/libredb/devcontainer-features/libredb-studio:1. It installs the newest release unless you name a version.',
    automated: false,
  },

  // --- cloud marketplaces (4 live) ---
  {
    id: 'digitalocean',
    name: 'DigitalOcean Marketplace',
    category: 'cloud-marketplaces',
    platforms: ['Cloud'],
    url: 'https://marketplace.digitalocean.com/apps/libredb-studio',
    note: 'Provisioned straight from DigitalOcean’s marketplace.',
    automated: false,
  },
  {
    id: 'aws-marketplace',
    name: 'AWS Marketplace',
    category: 'cloud-marketplaces',
    platforms: ['Cloud'],
    url: 'https://aws.amazon.com/marketplace/pp/prodview-tsahkrgdqpnws',
    note: 'A free AMI product.',
    automated: false,
  },
  {
    id: 'azure-marketplace',
    name: 'Azure Marketplace',
    category: 'cloud-marketplaces',
    platforms: ['Cloud'],
    url: 'https://marketplace.microsoft.com/en-us/product/libredb.libredb-studio',
    note: 'A free (“Get It Now”) Azure Application solution template.',
    automated: false,
  },
  {
    id: 'gcp-marketplace',
    name: 'Google Cloud Marketplace',
    category: 'cloud-marketplaces',
    platforms: ['Kubernetes', 'Cloud'],
    url: 'https://console.cloud.google.com/marketplace/product/libredb-public/libredb-studio',
    note: 'A free Terraform Kubernetes app, deployed from the Google Cloud console into your own GKE cluster.',
    automated: false,
  },
];

/** Every channel in channels.yaml: the live ones above, and those pending or deprecated, which are never named. */
export const inventoryTotal = channels.length + 11 + 1;
