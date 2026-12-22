---
name: apt-repo-update
description: Build iphoneos-arm .deb packages and regenerate the Cydia/Sileo APT repo indexes (Packages, Packages.{gz,bz2,xz,zst}) for the mamz-zone/oman repo.
---
# Updating the oman APT repo

This repository is a Cydia/Sileo-style APT repo. The repo metadata lives in the
`release` file at the root (Origin `mamz-zone`, Architectures `iphoneos-arm`).

## Tools (installed by `.agents/environment.json`)
`dpkg-deb`, `dpkg-scanpackages` (dpkg-dev), `apt-ftparchive` (apt-utils),
`gzip`, `bzip2`, `xz`, `zstd`.

## Build a package
```bash
# pkg/DEBIAN/control must contain Package, Version, Architecture: iphoneos-arm, Maintainer, Description
dpkg-deb -Zgzip -b pkg debs/<package>_<version>_iphoneos-arm.deb
```
Use `-Zgzip` (or `-Zxz`) for compatibility with older jailbreak package managers.

## Regenerate indexes (run from the repo root)
```bash
mkdir -p debs
dpkg-scanpackages -m debs /dev/null > Packages
gzip -kf Packages; bzip2 -kf Packages; xz -kf Packages; zstd -qkf Packages
```

## Notes
- Package managers usually expect the metadata file to be called `Release`. The
  file in this repo is `release` (lowercase), so check whether clients need it
  renamed or copied before you publish.
- To add checksums to the Release file, append the output of
  `apt-ftparchive release .`, keeping the existing Origin/Label/Suite fields.
