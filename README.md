# AnexePDF

Aplicação web para juntar PDFs, converter imagens em PDF e gerar apresentações PowerPoint a partir de imagens. O processamento dos arquivos acontece localmente no navegador.

## Estrutura

```text
AnexePDF/
├── index.html                  # Página, metadados de SEO e estrutura da interface
├── README.md                   # Documentação do projeto
└── assets/
    ├── css/
    │   └── styles.css          # Estilos, animações, tema escuro e acessibilidade
    ├── images/
    │   └── Icon.png            # Logotipo, favicon e ícone Apple
    └── js/
        ├── tailwind.config.js # Cores, fontes e sombras do Tailwind
        └── app.js             # Lógica da aplicação
```

## Executar

Abra `index.html` em um navegador atualizado com JavaScript habilitado. Não é necessário instalar dependências ou executar uma etapa de build. Também é possível servir a pasta com um servidor HTTP estático.

As fontes e bibliotecas são carregadas por CDN, portanto é necessária conexão com a internet para carregá-las. Os documentos e imagens selecionados são processados no dispositivo.

## Organização da lógica

`assets/js/app.js` mantém os blocos da aplicação no mesmo escopo isolado:

- Configuração, estado e referências aos elementos da interface.
- Utilitários de arquivos, nomes e downloads.
- Gerenciamento de tema e notificações.
- Validação, leitura e miniaturas de PDFs e imagens.
- Exportação de PDF e PowerPoint.
- Modal de pré-visualização.
- Controle da interface, ordenação e eventos.

## Dependências e carregamento

O `index.html` carrega Tailwind CSS e, em seguida, `assets/js/tailwind.config.js`. Lucide, PDF-Lib, PDF.js, PptxGenJS e SortableJS continuam sendo carregados pelas mesmas CDNs. O worker do PDF.js é configurado em `app.js`.

O script `app.js` fica no final do corpo da página, após os elementos que ele utiliza, e inicializa a aplicação no evento `DOMContentLoaded`. Preserve essa ordem ao editar os scripts.

## Publicação

Publique `index.html` junto com toda a pasta `assets`, preservando os nomes, as maiúsculas e os caminhos relativos. O projeto pode ser hospedado em um serviço de arquivos estáticos.

O título, a descrição, os metadados de compartilhamento e os dados estruturados ficam no `<head>` do `index.html`. A URL canônica pode ser adicionada quando o domínio público estiver definido.
