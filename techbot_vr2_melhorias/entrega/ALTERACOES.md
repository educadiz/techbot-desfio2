# Alterações realizadas

- Em `engine/reh_engine.py`, a busca semântica RAG agora ocorre depois das verificações de jailbreak, fatos operacionais e handoff.
- Mensagens bloqueadas ou atendidas por essas regras locais não disparam uma busca RAG desnecessária. O fluxo de resposta e a injeção de dependências foram mantidos.
- Validação: sintaxe dos arquivos Python conferida. A suíte de roteamento depende do projeto-base TECHBOOT-REH, que não está incluído nesta entrega.
