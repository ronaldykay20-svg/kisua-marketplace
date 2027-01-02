// O que a função «importar-fundo» usa dos outros ficheiros. Junta-se tudo em
// «nucleo.js» (o envio tem um limite de tamanho). Depois de mudar um leitor:
// npx esbuild supabase/functions/importar-fundo/entrada.ts --bundle --format=esm --platform=neutral --minify --keep-names --charset=utf8 --outfile=supabase/functions/importar-fundo/nucleo.js
export { lerEGuardar } from "./guardar.ts";
export { cors } from "../importar-redicom/ler.ts";
