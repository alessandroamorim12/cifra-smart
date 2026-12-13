# Cifra Smart

Cifras, repertórios e missas do ministério de música: biblioteca com busca, transposição, capo inteligente,
seção Missa por partes, repertórios por evento com PDF, modo palco com pedal, afinador e áudio de referência.

- App: https://alessandroamorim12.github.io/cifra-smart/
- Este repositório tem **só o código**. As músicas ficam no banco (Supabase), protegidas por login com aprovação.
- `src/` é o código-fonte do app; `python build.py` monta `app.js`.
- `import.js` lê músicas em Word (.docx), PDF e texto direto no navegador.
- `sw.js` deixa o app funcionando sem internet depois do primeiro acesso.
