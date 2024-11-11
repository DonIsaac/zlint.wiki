import { promises as fs, Dirent } from 'fs'

function renderGroup(name: string) { }

async function main() {
    const ents = await topLevelEntries()
    console.log(ents)
}

const topLevelEntries = async (): Promise<string[]> => {
    type Filter = (ent: Dirent) => boolean

    const isWantedDir: Filter = ent =>
        ent.isDirectory() &&
        !ent.name.startsWith('.') &&
        !new Set(['node_modules', 'bin']).has(ent.name)
    const isWantedFile: Filter = ent => ent.isFile() && ent.name.endsWith('.md')

    return (await fs.readdir(process.cwd(), { withFileTypes: true }))
        .filter(ent => isWantedDir(ent) || isWantedFile(ent))
        .map(ent => ent.name)

}

if (require.main === module) {
    main().catch(e => (console.error(e), process.exit(1)))
}
