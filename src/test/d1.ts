import { readFileSync, readdirSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import type { SQLInputValue } from 'node:sqlite'

// D1 refuses longer LIKE patterns. Node's types don't know the option yet.
const options = { open: true, limits: { likePatternLength: 50 } }

/** An in-memory SQLite with every migration applied. */
export function migrated() {
  const sqlite = new DatabaseSync(':memory:', options)
  for (const file of readdirSync('migrations').sort())
    sqlite.exec(readFileSync(`migrations/${file}`, 'utf8'))
  return sqlite
}

/** The parts of D1 the site uses, over an in-memory SQLite. */
export function fakeD1(sqlite: DatabaseSync) {
  const prepare = (sql: string, params: Array<SQLInputValue> = []) => {
    const values = Object.fromEntries(
      params.map((value, i) => [`?${i + 1}`, value]),
    )
    const all = () => ({ results: sqlite.prepare(sql).all(values) })
    return {
      bind: (...bound: Array<SQLInputValue>) => prepare(sql, bound),
      all,
      first: () => all().results.at(0) ?? null,
      run: () => ({
        meta: { changes: Number(sqlite.prepare(sql).run(values).changes) },
      }),
    }
  }
  return {
    prepare: (sql: string) => prepare(sql),
    // Like D1's: all of it is saved, or none.
    batch: async (statements: Array<ReturnType<typeof prepare>>) => {
      await Promise.resolve()
      sqlite.exec('BEGIN')
      try {
        const results = statements.map((s) => s.all())
        sqlite.exec('COMMIT')
        return results
      } catch (error) {
        sqlite.exec('ROLLBACK')
        throw error
      }
    },
  } as unknown as D1Database
}
