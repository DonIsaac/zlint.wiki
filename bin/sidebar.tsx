#!/usr/bin/env bun

import React from 'react';
import ReactDOM from 'react-dom/server';
import type { FC } from 'react';
import fs, { type Dirent } from 'fs';
import path from 'path';
import prettier from 'prettier';
import assert from 'assert';
import sidebarMeta from './meta.json' assert { type: 'json' };

const constants = {
    /** Filename where generated sidebar is written to */
    filename: '_Sidebar.md',
    title: 'Documentation',
    /** ignored top-level directories. No nav groups are generated for these. */
    ignoredDirs: new Set(['node_modules', 'bin']),
    /** ignored top-level files. No pages are generated for these. */
    ignoredFiles: new Set<string>(),
};
constants.ignoredFiles.add(constants.filename);

async function main() {
    const ents = await topLevelEntries();
    // console.log(ents)

    let nav = ReactDOM.renderToStaticMarkup(<Sidebar title={constants.title} ents={ents} />);
    nav = await prettier.format(nav, { parser: 'html', printWidth: 120 });
    Bun.write(Bun.file(constants.filename), nav);
}

const Sidebar: FC<{ title: string; ents: Dirent[] }> = ({ title, ents }) => (
    <nav className="sidebar-navigation">
        <h1>{title}</h1>
        <Group name="$root" ents={ents} />
    </nav>
);

type GroupProps = {
    /** Used to get config from meta.json. Not rendered. */
    name: string;
    ents: Dirent[];
};
const Group: FC<GroupProps> = ({ name, ents }) => {
    const order: string[] | undefined = sidebarMeta[name]?.order;
    assert(order == null || Array.isArray(order));

    /*
        `order` is a possibly-incomplete list of page names (w/o file extension).
        Those present get ordered in that way.
        1. Pull those entries out of ents so that desired order is preserved.
        2. Append remaining entries to the end. We don't care about their order.
    */
    let sorted = ents;
    if (order) {
        const ordered: Dirent[] = [];
        for (const o of order) {
            const idx = ents.findIndex(e => noMd(e.name) === o);
            // Move entry out of ents and into ordered list.
            if (idx > 0) {
                ordered.push(ents[idx]);
                ents.splice(idx, 1);
            }
        }
        sorted = ordered.concat(ents);
    }

    return (
        <ul style={{ listStyle: 'none' }}>
            {sorted.map(ent => (
                <li key={ent.name}>{ent.isFile() ? <File ent={ent} /> : <Dir ent={ent} />}</li>
            ))}
        </ul>
    );
};

const File: FC<{ ent: Dirent }> = ({ ent }) => (
    <strong>
        <a href={filenameToUrl(ent.name)}>{filenameToTitle(ent.name)}</a>
    </strong>
);
const Dir: FC<{ ent: Dirent }> = ({ ent }) => (
    <>
        <strong>{filenameToTitle(ent.name)}</strong>
        <Group
            name={ent.name}
            ents={fs.readdirSync(path.join(ent.parentPath, ent.name), {
                withFileTypes: true,
            })}
        />
    </>
);

const topLevelEntries = async (): Promise<Dirent[]> => {
    type Filter = (ent: Dirent) => boolean;

    const isWantedFile: Filter = ent =>
        ent.isFile() && ent.name.endsWith('.md') && !constants.ignoredFiles.has(ent.name);
    const isWantedDir: Filter = ent =>
        ent.isDirectory() && !ent.name.startsWith('.') && !constants.ignoredDirs.has(ent.name);

    return (await fs.promises.readdir(process.cwd(), { withFileTypes: true })).filter(
        ent => isWantedDir(ent) || isWantedFile(ent)
    );
};

const noMd = (name: string): string => name.replace(/\.md$/, '');
const filenameToTitle = (filename: string) => noMd(filename).replaceAll('-', ' ');
const filenameToUrl = (filename: string) => encodeURI(noMd(filename));

if (require.main === module) {
    main().catch(e => (console.error(e), process.exit(1)));
}
