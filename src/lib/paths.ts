/** O app pode viver num subdiretório (GitHub Pages), então nada de caminho cravado. */
const BASE = import.meta.env.BASE_URL

export const basename = BASE.replace(/\/$/, '')

/** Caminho da página pública de uma barbearia, já com o prefixo do deploy. */
export const publicPath = (slug: string) => `${BASE}b/${slug}`

/** URL absoluta para colar na bio do Instagram. */
export const publicUrl = (slug: string) => `${window.location.origin}${publicPath(slug)}`
