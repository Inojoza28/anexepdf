    /**
     * AnexePDF — Aplicação Web 100% Client-Side
     * Arquitetura modular organizada em:
     * 1. Config & State
     * 2. ThemeManager
     * 3. NotificationManager (Toasts acessíveis)
     * 4. FileProcessor (Validação, PDF.js thumbnails, leitura segura)
     * 5. ExportEngine (PDF-Lib unificação + PptxGenJS geração)
     * 6. PreviewModal (Visualizador ampliado de imagens e PDFs)
     * 7. UIController (Renderização de cards, SortableJS, eventos)
     */

    (function () {
      'use strict';

      // Configurar worker do PDF.js
      if (window.pdfjsLib) {
        window.pdfjsLib.GlobalWorkerOptions.workerSrc =
          'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
      }

      const CONFIG = {
        MAX_FILE_SIZE_BYTES: 100 * 1024 * 1024, // 100 MB por arquivo
        ALLOWED_MIME_TYPES: [
          'application/pdf',
          'image/jpeg',
          'image/jpg',
          'image/png',
          'image/webp',
        ],
        ALLOWED_EXTENSIONS: ['pdf', 'jpg', 'jpeg', 'png', 'webp'],
      };

      // Estado central da aplicação
      const state = {
        files: [], // Array de objetos FileItem
        isProcessing: false,
        sortableInstance: null,
        preview: {
          itemId: null,
          currentPage: 1,
          pdfDoc: null,
        },
      };

      // Referências de elementos do DOM
      const dom = {
        themeToggleBtn: document.getElementById('themeToggleBtn'),
        dropZone: document.getElementById('dropZone'),
        fileInput: document.getElementById('fileInput'),
        cameraInput: document.getElementById('cameraInput'),
        selectFilesBtn: document.getElementById('selectFilesBtn'),
        cameraBtn: document.getElementById('cameraBtn'),
        workspaceSection: document.getElementById('workspaceSection'),
        fileListContainer: document.getElementById('fileListContainer'),
        filesCountBadge: document.getElementById('filesCountBadge'),
        addMoreBtn: document.getElementById('addMoreBtn'),
        clearAllBtn: document.getElementById('clearAllBtn'),
        advancedToggleBtn: document.getElementById('advancedToggleBtn'),
        advancedPanel: document.getElementById('advancedPanel'),
        advancedChevron: document.getElementById('advancedChevron'),
        pptxAspectContainer: document.getElementById('pptxAspectContainer'),
        pdfPageSize: document.getElementById('pdfPageSize'),
        pdfOrientation: document.getElementById('pdfOrientation'),
        pdfMargin: document.getElementById('pdfMargin'),
        pdfQuality: document.getElementById('pdfQuality'),
        summaryFileCount: document.getElementById('summaryFileCount'),
        summaryPageCount: document.getElementById('summaryPageCount'),
        summaryTotalSize: document.getElementById('summaryTotalSize'),
        outputFileName: document.getElementById('outputFileName'),
        downloadPdfBtn: document.getElementById('downloadPdfBtn'),
        downloadPptxBtn: document.getElementById('downloadPptxBtn'),
        progressContainer: document.getElementById('progressContainer'),
        progressStatusText: document.getElementById('progressStatusText'),
        progressPercentText: document.getElementById('progressPercentText'),
        progressBarFill: document.getElementById('progressBarFill'),
        successBanner: document.getElementById('successBanner'),
        successMessageText: document.getElementById('successMessageText'),
        mobileStickyBar: document.getElementById('mobileStickyBar'),
        mobileBarCount: document.getElementById('mobileBarCount'),
        mobileBarSize: document.getElementById('mobileBarSize'),
        mobilePdfBtn: document.getElementById('mobilePdfBtn'),
        mobilePptxBtn: document.getElementById('mobilePptxBtn'),
        toastContainer: document.getElementById('toastContainer'),
        previewModal: document.getElementById('previewModal'),
        previewModalTitle: document.getElementById('previewModalTitle'),
        previewModalMeta: document.getElementById('previewModalMeta'),
        previewModalBody: document.getElementById('previewModalBody'),
        previewModalFooter: document.getElementById('previewModalFooter'),
        prevPagePreviewBtn: document.getElementById('prevPagePreviewBtn'),
        nextPagePreviewBtn: document.getElementById('nextPagePreviewBtn'),
        previewPageIndicator: document.getElementById('previewPageIndicator'),
        closePreviewModalBtn: document.getElementById('closePreviewModalBtn'),
      };

      /* ==========================================================================
         1. UTILITÁRIOS GERAIS
         ========================================================================== */
      const Utils = {
        generateId() {
          return 'file_' + Date.now().toString(36) + '_' + Math.random().toString(36).substring(2, 8);
        },

        formatBytes(bytes) {
          if (bytes === 0) return '0 B';
          const k = 1024;
          const sizes = ['B', 'KB', 'MB', 'GB'];
          const i = Math.floor(Math.log(bytes) / Math.log(k));
          return parseFloat((bytes / Math.pow(k, i)).toFixed(i === 0 ? 0 : 1)) + ' ' + sizes[i];
        },

        getExtension(fileName) {
          const parts = fileName.split('.');
          return parts.length > 1 ? parts.pop().toLowerCase() : '';
        },

        sanitizeFileName(name) {
          const cleaned = (name || 'AnexePDF-documento')
            .trim()
            .replace(/[<>:"/\\|?*\x00-\x1F]/g, '-')
            .replace(/\.(pdf|pptx)$/i, '');
          return cleaned || 'AnexePDF-documento';
        },

        escapeHtml(str) {
          const div = document.createElement('div');
          div.textContent = str;
          return div.innerHTML;
        },

        triggerBrowserDownload(blob, filename) {
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = filename;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          setTimeout(() => URL.revokeObjectURL(url), 10000);
        },
      };

      /* ==========================================================================
         2. GERENCIADOR DE TEMA (CLARO / ESCURO)
         ========================================================================== */
      const ThemeManager = {
        init() {
          // Tema claro (#F5F5F7 / #FFFFFF) é sempre o padrão inicial.
          // Ativa o modo escuro somente se o usuário tiver escolhido manualmente antes.
          let savedTheme = 'light';
          try {
            savedTheme = localStorage.getItem('anexepdf_theme');
          } catch {
            // A troca de tema continua disponível quando o armazenamento está bloqueado.
          }
          this.apply(savedTheme === 'dark');

          dom.themeToggleBtn.addEventListener('click', () => {
            const isDark = !document.documentElement.classList.contains('dark');
            this.apply(isDark);
            try {
              localStorage.setItem('anexepdf_theme', isDark ? 'dark' : 'light');
            } catch {
              // Mantém o tema escolhido durante esta visita.
            }
          });
        },

        apply(isDark) {
          document.documentElement.classList.toggle('dark', isDark);
          dom.themeToggleBtn.setAttribute('aria-checked', String(isDark));
          dom.themeToggleBtn.title = isDark ? 'Ativar tema claro' : 'Ativar tema escuro';
        },
      };

      /* ==========================================================================
         3. GERENCIADOR DE NOTIFICAÇÕES (TOASTS)
         ========================================================================== */
      const NotificationManager = {
        show(message, type = 'error', duration = 5000) {
          const toast = document.createElement('div');
          const isError = type === 'error';
          const bgClass = isError
            ? 'bg-white dark:bg-apple-darkCard border-apple-error/40 text-apple-text dark:text-[#F5F5F7]'
            : 'bg-white dark:bg-apple-darkCard border-apple-border dark:border-apple-darkBorder text-apple-text dark:text-[#F5F5F7]';
          const iconColor = isError ? 'text-apple-error' : 'text-apple-blue';
          const iconName = isError ? 'alert-circle' : 'info';

          toast.className = `pointer-events-auto flex items-start gap-3 p-3.5 rounded-2xl border shadow-apple-lg ${bgClass} animate-card-enter`;
          toast.innerHTML = `
            <i data-lucide="${iconName}" class="w-5 h-5 ${iconColor} shrink-0 mt-0.5"></i>
            <div class="flex-1 text-xs sm:text-sm leading-snug">${Utils.escapeHtml(message)}</div>
            <button type="button" aria-label="Fechar aviso" class="text-apple-secondary hover:text-apple-text dark:hover:text-white p-0.5">
              <i data-lucide="x" class="w-4 h-4"></i>
            </button>
          `;

          const closeBtn = toast.querySelector('button');
          const removeToast = () => {
            toast.style.opacity = '0';
            toast.style.transform = 'translateY(-6px)';
            toast.style.transition = 'all 0.2s ease';
            setTimeout(() => toast.remove(), 200);
          };

          closeBtn.addEventListener('click', removeToast);
          dom.toastContainer.appendChild(toast);
          if (window.lucide) window.lucide.createIcons({ root: toast });

          if (duration > 0) {
            setTimeout(removeToast, duration);
          }
        },
      };

      /* ==========================================================================
         4. PROCESSAMENTO E VALIDAÇÃO DE ARQUIVOS
         ========================================================================== */
      const FileProcessor = {
        async processFiles(fileList) {
          const incomingFiles = Array.from(fileList || []);
          if (!incomingFiles.length) return;

          UIController.hideSuccessBanner();

          for (const file of incomingFiles) {
            try {
              const ext = Utils.getExtension(file.name);
              const isAllowedType =
                CONFIG.ALLOWED_MIME_TYPES.includes(file.type) ||
                CONFIG.ALLOWED_EXTENSIONS.includes(ext);

              if (!isAllowedType) {
                NotificationManager.show(
                  `O arquivo "${file.name}" não é suportado. Envie apenas PDF, JPG, JPEG, PNG ou WEBP.`
                );
                continue;
              }

              if (file.size === 0) {
                NotificationManager.show(`O arquivo "${file.name}" está vazio ou corrompido.`);
                continue;
              }

              if (file.size > CONFIG.MAX_FILE_SIZE_BYTES) {
                NotificationManager.show(
                  `O arquivo "${file.name}" excede o limite de 100 MB (${Utils.formatBytes(file.size)}).`
                );
                continue;
              }

              const isPdf = file.type === 'application/pdf' || ext === 'pdf';
              const arrayBuffer = await file.arrayBuffer();

              if (isPdf) {
                const pdfMeta = await this.inspectPdf(arrayBuffer, file.name);
                state.files.push({
                  id: Utils.generateId(),
                  file,
                  name: file.name,
                  size: file.size,
                  type: 'pdf',
                  formatLabel: 'PDF',
                  pageCount: pdfMeta.pageCount,
                  thumbnailUrl: pdfMeta.thumbnailUrl,
                  arrayBuffer,
                });
              } else {
                const imgMeta = await this.inspectImage(file);
                state.files.push({
                  id: Utils.generateId(),
                  file,
                  name: file.name,
                  size: file.size,
                  type: 'image',
                  formatLabel: ext.toUpperCase() || 'IMG',
                  pageCount: 1,
                  thumbnailUrl: imgMeta.dataUrl,
                  width: imgMeta.width,
                  height: imgMeta.height,
                  arrayBuffer,
                });
              }
            } catch (err) {
              console.error('Erro ao processar arquivo:', file.name, err);
              if (err && err.name === 'PasswordException') {
                NotificationManager.show(
                  `O PDF "${file.name}" está protegido por senha. Remova a senha antes de anexá-lo.`
                );
              } else {
                NotificationManager.show(
                  `Não foi possível ler "${file.name}". O arquivo pode estar corrompido ou protegido.`
                );
              }
            }
          }

          UIController.render();
        },

        async inspectPdf(arrayBuffer, fileName) {
          // Clonar buffer para o PDF.js não desconectar o buffer original usado depois pelo PDF-Lib
          const clonedBuffer = arrayBuffer.slice(0);
          const loadingTask = window.pdfjsLib.getDocument({ data: clonedBuffer });
          const pdfDoc = await loadingTask.promise;

          if (pdfDoc.numPages < 1) {
            throw new Error('PDF sem páginas');
          }

          // Renderizar página 1 como miniatura nítida
          const page = await pdfDoc.getPage(1);
          const viewport = page.getViewport({ scale: 1 });
          const targetWidth = 360;
          const scale = targetWidth / viewport.width;
          const scaledViewport = page.getViewport({ scale });

          const canvas = document.createElement('canvas');
          const ctx = canvas.getContext('2d');
          canvas.width = Math.floor(scaledViewport.width);
          canvas.height = Math.floor(scaledViewport.height);

          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, canvas.width, canvas.height);

          await page.render({
            canvasContext: ctx,
            viewport: scaledViewport,
          }).promise;

          const thumbnailUrl = canvas.toDataURL('image/jpeg', 0.85);
          const pageCount = pdfDoc.numPages;
          await pdfDoc.destroy();

          return { pageCount, thumbnailUrl };
        },

        inspectImage(file) {
          return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => {
              const dataUrl = reader.result;
              const img = new Image();
              img.onload = () => {
                resolve({
                  dataUrl,
                  width: img.naturalWidth || img.width,
                  height: img.naturalHeight || img.height,
                });
              };
              img.onerror = () => reject(new Error('Imagem inválida ou corrompida'));
              img.src = dataUrl;
            };
            reader.onerror = () => reject(new Error('Erro de leitura da imagem'));
            reader.readAsDataURL(file);
          });
        },
      };

      /* ==========================================================================
         5. MOTOR DE EXPORTAÇÃO (PDF-LIB & PPTXGENJS)
         ========================================================================== */
      const ExportEngine = {
        /**
         * Converte qualquer imagem (incluindo WEBP) via Canvas para PNG ou JPEG bytes compatíveis com PDF-Lib
         */
        async prepareImageForPdf(item, qualityMode) {
          return new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = () => {
              const canvas = document.createElement('canvas');
              let targetW = img.naturalWidth;
              let targetH = img.naturalHeight;

              // Se qualidade compactada, reduz resolução extrema mantendo nitidez
              if (qualityMode === 'compressed') {
                const maxDim = 1600;
                if (targetW > maxDim || targetH > maxDim) {
                  const ratio = Math.min(maxDim / targetW, maxDim / targetH);
                  targetW = Math.round(targetW * ratio);
                  targetH = Math.round(targetH * ratio);
                }
              }

              canvas.width = targetW;
              canvas.height = targetH;
              const ctx = canvas.getContext('2d');

              // Fundo branco para evitar fundo preto ao converter transparências para JPEG
              const useJpeg = qualityMode === 'compressed' || item.file.type === 'image/jpeg' || item.file.type === 'image/jpg';
              if (useJpeg) {
                ctx.fillStyle = '#FFFFFF';
                ctx.fillRect(0, 0, targetW, targetH);
              }

              ctx.drawImage(img, 0, 0, targetW, targetH);

              const mime = useJpeg ? 'image/jpeg' : 'image/png';
              const quality = qualityMode === 'compressed' ? 0.72 : 0.94;

              canvas.toBlob(
                async (blob) => {
                  if (!blob) return reject(new Error('Falha ao processar imagem'));
                  const bytes = await blob.arrayBuffer();
                  resolve({
                    bytes,
                    isJpeg: useJpeg,
                    width: targetW,
                    height: targetH,
                  });
                },
                mime,
                quality
              );
            };
            img.onerror = () => reject(new Error(`Falha ao carregar imagem ${item.name}`));
            img.src = item.thumbnailUrl;
          });
        },

        async generatePdf() {
          if (state.isProcessing || state.files.length === 0) return;

          state.isProcessing = true;
          UIController.setExportLoading(true, 'Iniciando unificação do PDF...', 5);

          try {
            const { PDFDocument } = window.PDFLib;
            const mergedPdf = await PDFDocument.create();

            // Ler opções avançadas
            const pageSizeOpt = dom.pdfPageSize.value; // 'original' | 'a4'
            const orientationOpt = dom.pdfOrientation.value; // 'auto' | 'portrait' | 'landscape'
            const marginOpt = dom.pdfMargin.value; // 'none' | 'small' | 'standard'
            const qualityOpt = dom.pdfQuality.value; // 'original' | 'compressed'

            const marginMap = { none: 0, small: 20, standard: 40 };
            const marginPt = marginMap[marginOpt] || 0;

            const totalItems = state.files.length;

            for (let i = 0; i < totalItems; i++) {
              const item = state.files[i];
              const pct = Math.round(10 + (i / totalItems) * 80);
              UIController.setExportLoading(
                true,
                `Processando (${i + 1}/${totalItems}): ${item.name}`,
                pct
              );

              if (item.type === 'pdf') {
                const srcPdf = await PDFDocument.load(item.arrayBuffer.slice(0), {
                  ignoreEncryption: false,
                });
                const pageIndices = srcPdf.getPageIndices();

                if (pageSizeOpt === 'original' && orientationOpt === 'auto' && marginPt === 0) {
                  // Cópia direta mantendo 100% da estrutura original
                  const copiedPages = await mergedPdf.copyPages(srcPdf, pageIndices);
                  copiedPages.forEach((p) => mergedPdf.addPage(p));
                } else {
                  // Incorporar páginas respeitando tamanho A4, orientação ou margens
                  const embeddedPages = await mergedPdf.embedPdf(srcPdf, pageIndices);
                  for (const embPage of embeddedPages) {
                    const srcW = embPage.width;
                    const srcH = embPage.height;
                    const { pageW, pageH } = this.computePageDimensions(
                      srcW,
                      srcH,
                      pageSizeOpt,
                      orientationOpt
                    );

                    const page = mergedPdf.addPage([pageW, pageH]);
                    const availW = Math.max(10, pageW - marginPt * 2);
                    const availH = Math.max(10, pageH - marginPt * 2);
                    const scale = Math.min(availW / srcW, availH / srcH);
                    const drawW = srcW * scale;
                    const drawH = srcH * scale;
                    const x = (pageW - drawW) / 2;
                    const y = (pageH - drawH) / 2;

                    page.drawPage(embPage, { x, y, width: drawW, height: drawH });
                  }
                }
              } else {
                // Imagem -> 1 página individual
                const prepared = await this.prepareImageForPdf(item, qualityOpt);
                const embeddedImg = prepared.isJpeg
                  ? await mergedPdf.embedJpg(prepared.bytes)
                  : await mergedPdf.embedPng(prepared.bytes);

                const { pageW, pageH } = this.computePageDimensions(
                  prepared.width,
                  prepared.height,
                  pageSizeOpt,
                  orientationOpt
                );

                const page = mergedPdf.addPage([pageW, pageH]);
                const availW = Math.max(10, pageW - marginPt * 2);
                const availH = Math.max(10, pageH - marginPt * 2);
                const scale = Math.min(availW / prepared.width, availH / prepared.height);
                const drawW = prepared.width * scale;
                const drawH = prepared.height * scale;
                const x = (pageW - drawW) / 2;
                const y = (pageH - drawH) / 2;

                page.drawImage(embeddedImg, { x, y, width: drawW, height: drawH });
              }
            }

            UIController.setExportLoading(true, 'Finalizando arquivo PDF...', 95);
            const finalPdfBytes = await mergedPdf.save();
            const blob = new Blob([finalPdfBytes], { type: 'application/pdf' });
            const baseName = Utils.sanitizeFileName(dom.outputFileName.value);

            Utils.triggerBrowserDownload(blob, `${baseName}.pdf`);

            UIController.setExportLoading(false, 'Concluído!', 100);
            UIController.showSuccessBanner(`"${baseName}.pdf" baixado com sucesso!`);
          } catch (err) {
            console.error('Erro ao gerar PDF:', err);
            UIController.setExportLoading(false);
            NotificationManager.show(
              'Ocorreu um erro ao gerar o PDF. Verifique se algum arquivo está corrompido.'
            );
          } finally {
            state.isProcessing = false;
          }
        },

        computePageDimensions(contentW, contentH, pageSizeOpt, orientationOpt) {
          // A4 em pontos PDF (72 DPI): 595.28 x 841.89
          const A4_SHORT = 595.28;
          const A4_LONG = 841.89;

          let isLandscape;
          if (orientationOpt === 'landscape') {
            isLandscape = true;
          } else if (orientationOpt === 'portrait') {
            isLandscape = false;
          } else {
            isLandscape = contentW > contentH;
          }

          if (pageSizeOpt === 'a4') {
            return isLandscape
              ? { pageW: A4_LONG, pageH: A4_SHORT }
              : { pageW: A4_SHORT, pageH: A4_LONG };
          }

          // Original: mantém proporção e dimensões base, rotacionando se o usuário forçou orientação
          if (orientationOpt === 'landscape' && contentH > contentW) {
            return { pageW: contentH, pageH: contentW };
          }
          if (orientationOpt === 'portrait' && contentW > contentH) {
            return { pageW: contentH, pageH: contentW };
          }
          return { pageW: contentW, pageH: contentH };
        },

        /**
         * Converte WEBP para PNG DataURL para compatibilidade total no PptxGenJS
         */
        async normalizeImageForPptx(item) {
          if (item.file.type !== 'image/webp') {
            return {
              dataUrl: item.thumbnailUrl,
              width: item.width,
              height: item.height,
            };
          }

          return new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = () => {
              const canvas = document.createElement('canvas');
              canvas.width = img.naturalWidth;
              canvas.height = img.naturalHeight;
              const ctx = canvas.getContext('2d');
              ctx.drawImage(img, 0, 0);
              resolve({
                dataUrl: canvas.toDataURL('image/png'),
                width: img.naturalWidth,
                height: img.naturalHeight,
              });
            };
            img.onerror = () => reject(new Error('Erro ao converter WEBP para slide'));
            img.src = item.thumbnailUrl;
          });
        },

        async generatePptx() {
          if (state.isProcessing || state.files.length === 0) return;

          const allImages = state.files.every((f) => f.type === 'image');
          if (!allImages) {
            NotificationManager.show(
              'A exportação em PowerPoint está disponível apenas quando todos os arquivos são imagens.'
            );
            return;
          }

          state.isProcessing = true;
          UIController.setExportLoading(true, 'Criando apresentação PowerPoint...', 10);

          try {
            const pptx = new window.PptxGenJS();
            const selectedRatio =
              document.querySelector('input[name="pptxRatio"]:checked')?.value || '16x9';

            // Dimensões em polegadas do PptxGenJS
            let slideW = 10;
            let slideH = 5.625;
            if (selectedRatio === '4x3') {
              pptx.layout = 'LAYOUT_4x3';
              slideW = 10;
              slideH = 7.5;
            } else {
              pptx.layout = 'LAYOUT_16x9';
              slideW = 10;
              slideH = 5.625;
            }

            const total = state.files.length;
            const marginInch = 0.25; // Margem elegante ao redor da imagem no slide
            const maxW = slideW - marginInch * 2;
            const maxH = slideH - marginInch * 2;

            for (let i = 0; i < total; i++) {
              const item = state.files[i];
              const pct = Math.round(15 + (i / total) * 75);
              UIController.setExportLoading(
                true,
                `Gerando slide ${i + 1} de ${total}: ${item.name}`,
                pct
              );

              const normalized = await this.normalizeImageForPptx(item);
              const slide = pptx.addSlide();
              slide.background = { color: 'FFFFFF' };

              // Cálculo proporcional ("contain") centralizado sem cortes ou distorções
              const imgRatio = normalized.width / normalized.height;
              const boxRatio = maxW / maxH;

              let finalW, finalH;
              if (imgRatio > boxRatio) {
                finalW = maxW;
                finalH = maxW / imgRatio;
              } else {
                finalH = maxH;
                finalW = maxH * imgRatio;
              }

              const posX = (slideW - finalW) / 2;
              const posY = (slideH - finalH) / 2;

              slide.addImage({
                data: normalized.dataUrl,
                x: posX,
                y: posY,
                w: finalW,
                h: finalH,
              });
            }

            UIController.setExportLoading(true, 'Salvando apresentação .pptx...', 95);
            const baseName = Utils.sanitizeFileName(dom.outputFileName.value);
            await pptx.writeFile({ fileName: `${baseName}.pptx` });

            UIController.setExportLoading(false, 'Concluído!', 100);
            UIController.showSuccessBanner(`"${baseName}.pptx" baixado com sucesso!`);
          } catch (err) {
            console.error('Erro ao gerar PowerPoint:', err);
            UIController.setExportLoading(false);
            NotificationManager.show('Não foi possível gerar o arquivo PowerPoint.');
          } finally {
            state.isProcessing = false;
          }
        },
      };

      /* ==========================================================================
         6. MODAL DE VISUALIZAÇÃO AMPLIADA (LIGHTBOX)
         ========================================================================== */
      const PreviewModal = {
        async open(itemId) {
          const item = state.files.find((f) => f.id === itemId);
          if (!item) return;

          state.preview.itemId = item.id;
          state.preview.currentPage = 1;
          if (state.preview.pdfDoc) {
            try {
              await state.preview.pdfDoc.destroy();
            } catch (_) {}
            state.preview.pdfDoc = null;
          }

          dom.previewModalTitle.textContent = item.name;
          dom.previewModalMeta.textContent = `${item.formatLabel} • ${Utils.formatBytes(item.size)} • ${
            item.pageCount === 1 ? '1 página' : `${item.pageCount} páginas`
          }`;
          dom.previewModalBody.innerHTML = `
            <div class="py-12 flex items-center gap-2 text-sm text-apple-secondary">
              <span class="w-2.5 h-2.5 rounded-full bg-apple-blue animate-ping"></span>
              Carregando visualização...
            </div>
          `;

          dom.previewModal.classList.remove('hidden');
          dom.previewModal.classList.add('flex');
          document.body.style.overflow = 'hidden';

          if (item.type === 'image') {
            dom.previewModalFooter.classList.add('hidden');
            dom.previewModalBody.innerHTML = `
              <img
                src="${item.thumbnailUrl}"
                alt="${Utils.escapeHtml(item.name)}"
                class="max-w-full max-h-[70vh] object-contain rounded-xl shadow-apple-md bg-white"
              />
            `;
          } else {
            try {
              const loadingTask = window.pdfjsLib.getDocument({
                data: item.arrayBuffer.slice(0),
              });
              state.preview.pdfDoc = await loadingTask.promise;

              if (state.preview.pdfDoc.numPages > 1) {
                dom.previewModalFooter.classList.remove('hidden');
              } else {
                dom.previewModalFooter.classList.add('hidden');
              }

              await this.renderPdfPage(1);
            } catch (err) {
              dom.previewModalBody.innerHTML = `<p class="text-sm text-apple-error py-8">Erro ao carregar visualização do PDF.</p>`;
            }
          }
        },

        async renderPdfPage(pageNum) {
          const pdfDoc = state.preview.pdfDoc;
          if (!pdfDoc) return;

          state.preview.currentPage = pageNum;
          dom.previewPageIndicator.textContent = `Página ${pageNum} de ${pdfDoc.numPages}`;
          dom.prevPagePreviewBtn.disabled = pageNum <= 1;
          dom.nextPagePreviewBtn.disabled = pageNum >= pdfDoc.numPages;

          const page = await pdfDoc.getPage(pageNum);
          const viewport = page.getViewport({ scale: 1.5 });
          const canvas = document.createElement('canvas');
          const ctx = canvas.getContext('2d');
          canvas.width = Math.floor(viewport.width);
          canvas.height = Math.floor(viewport.height);
          canvas.className = 'max-w-full h-auto rounded-xl shadow-apple-md bg-white';

          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, canvas.width, canvas.height);

          await page.render({ canvasContext: ctx, viewport }).promise;
          dom.previewModalBody.innerHTML = '';
          dom.previewModalBody.appendChild(canvas);
        },

        async close() {
          dom.previewModal.classList.add('hidden');
          dom.previewModal.classList.remove('flex');
          document.body.style.overflow = '';
          if (state.preview.pdfDoc) {
            try {
              await state.preview.pdfDoc.destroy();
            } catch (_) {}
            state.preview.pdfDoc = null;
          }
        },
      };

      /* ==========================================================================
         7. CONTROLADOR DE INTERFACE (UI CONTROLLER)
         ========================================================================== */
      const UIController = {
        init() {
          this.bindEvents();
          this.initSortable();
          if (window.lucide) window.lucide.createIcons();
        },

        bindEvents() {
          // Seleção via botões e dropzone
          dom.selectFilesBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            dom.fileInput.click();
          });

          dom.cameraBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            dom.cameraInput.click();
          });

          dom.addMoreBtn.addEventListener('click', () => dom.fileInput.click());

          dom.dropZone.addEventListener('click', () => dom.fileInput.click());
          dom.dropZone.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              dom.fileInput.click();
            }
          });

          dom.fileInput.addEventListener('change', (e) => {
            FileProcessor.processFiles(e.target.files);
            e.target.value = '';
          });

          dom.cameraInput.addEventListener('change', (e) => {
            FileProcessor.processFiles(e.target.files);
            e.target.value = '';
          });

          // Drag & Drop nativo de arquivos externos na Dropzone e na janela
          ['dragenter', 'dragover'].forEach((evtName) => {
            dom.dropZone.addEventListener(evtName, (e) => {
              e.preventDefault();
              e.stopPropagation();
              dom.dropZone.classList.add('border-apple-blue', 'bg-apple-blue/5', 'scale-[1.01]');
            });
          });

          ['dragleave', 'drop'].forEach((evtName) => {
            dom.dropZone.addEventListener(evtName, (e) => {
              e.preventDefault();
              e.stopPropagation();
              dom.dropZone.classList.remove('border-apple-blue', 'bg-apple-blue/5', 'scale-[1.01]');
            });
          });

          dom.dropZone.addEventListener('drop', (e) => {
            const dt = e.dataTransfer;
            if (dt && dt.files && dt.files.length > 0) {
              FileProcessor.processFiles(dt.files);
            }
          });

          // Limpar tudo
          dom.clearAllBtn.addEventListener('click', () => {
            state.files = [];
            this.hideSuccessBanner();
            this.render();
          });

          // Accordion Opções Avançadas
          dom.advancedToggleBtn.addEventListener('click', () => {
            const isExpanded = dom.advancedToggleBtn.getAttribute('aria-expanded') === 'true';
            dom.advancedToggleBtn.setAttribute('aria-expanded', String(!isExpanded));
            dom.advancedPanel.classList.toggle('hidden');
            dom.advancedChevron.style.transform = !isExpanded ? 'rotate(180deg)' : 'rotate(0deg)';
          });

          // Botões de Download (Desktop e Mobile)
          dom.downloadPdfBtn.addEventListener('click', () => ExportEngine.generatePdf());
          dom.mobilePdfBtn.addEventListener('click', () => ExportEngine.generatePdf());
          dom.downloadPptxBtn.addEventListener('click', () => ExportEngine.generatePptx());
          dom.mobilePptxBtn.addEventListener('click', () => ExportEngine.generatePptx());

          // Eventos do Modal de Visualização
          dom.closePreviewModalBtn.addEventListener('click', () => PreviewModal.close());
          dom.previewModal.addEventListener('click', (e) => {
            if (e.target === dom.previewModal) PreviewModal.close();
          });
          document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && !dom.previewModal.classList.contains('hidden')) {
              PreviewModal.close();
            }
          });

          dom.prevPagePreviewBtn.addEventListener('click', () => {
            if (state.preview.currentPage > 1) {
              PreviewModal.renderPdfPage(state.preview.currentPage - 1);
            }
          });

          dom.nextPagePreviewBtn.addEventListener('click', () => {
            if (
              state.preview.pdfDoc &&
              state.preview.currentPage < state.preview.pdfDoc.numPages
            ) {
              PreviewModal.renderPdfPage(state.preview.currentPage + 1);
            }
          });
        },

        initSortable() {
          if (!window.Sortable) return;
          state.sortableInstance = new window.Sortable(dom.fileListContainer, {
            animation: 220,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            ghostClass: 'sortable-ghost',
            chosenClass: 'sortable-chosen',
            dragClass: 'sortable-drag',
            delay: 80,
            delayOnTouchOnly: true,
            filter: 'button',
            preventOnFilter: false,
            onEnd: (evt) => {
              if (evt.oldIndex === evt.newIndex) return;
              const movedItem = state.files.splice(evt.oldIndex, 1)[0];
              state.files.splice(evt.newIndex, 0, movedItem);
              this.hideSuccessBanner();
              this.render();
            },
          });
        },

        moveFile(index, direction) {
          const targetIndex = index + direction;
          if (targetIndex < 0 || targetIndex >= state.files.length) return;
          const temp = state.files[index];
          state.files[index] = state.files[targetIndex];
          state.files[targetIndex] = temp;
          this.hideSuccessBanner();
          this.render();
        },

        removeFile(id) {
          state.files = state.files.filter((f) => f.id !== id);
          this.hideSuccessBanner();
          this.render();
        },

        setExportLoading(isLoading, statusText = '', percent = 0) {
          dom.downloadPdfBtn.disabled = isLoading;
          dom.downloadPptxBtn.disabled = isLoading;
          dom.mobilePdfBtn.disabled = isLoading;
          dom.mobilePptxBtn.disabled = isLoading;

          if (isLoading) {
            this.hideSuccessBanner();
            dom.progressContainer.classList.remove('hidden');
            dom.progressStatusText.lastChild.textContent = ` ${statusText}`;
            dom.progressPercentText.textContent = `${percent}%`;
            dom.progressBarFill.style.width = `${percent}%`;
          } else {
            setTimeout(() => {
              dom.progressContainer.classList.add('hidden');
              dom.progressBarFill.style.width = '0%';
            }, 350);
          }
        },

        showSuccessBanner(message) {
          dom.successMessageText.textContent = message;
          dom.successBanner.classList.remove('hidden');
          if (window.lucide) window.lucide.createIcons({ root: dom.successBanner });
        },

        hideSuccessBanner() {
          dom.successBanner.classList.add('hidden');
        },

        render() {
          const count = state.files.length;

          if (count === 0) {
            dom.workspaceSection.classList.add('hidden');
            dom.mobileStickyBar.classList.add('translate-y-full');
            dom.fileListContainer.innerHTML = '';
            return;
          }

          dom.workspaceSection.classList.remove('hidden');
          dom.mobileStickyBar.classList.remove('translate-y-full');

          // Atualizar contadores e resumo
          const totalSize = state.files.reduce((acc, f) => acc + f.size, 0);
          const totalPages = state.files.reduce((acc, f) => acc + f.pageCount, 0);
          const allImages = state.files.every((f) => f.type === 'image');

          const countLabel = count === 1 ? '1 arquivo' : `${count} arquivos`;
          const pagesLabel =
            totalPages === 1 ? '1 página/slide' : `${totalPages} páginas/slides`;

          dom.filesCountBadge.textContent = countLabel;
          dom.summaryFileCount.textContent = countLabel;
          dom.summaryPageCount.textContent = pagesLabel;
          dom.summaryTotalSize.textContent = Utils.formatBytes(totalSize);

          dom.mobileBarCount.textContent = `${countLabel} • ${pagesLabel}`;
          dom.mobileBarSize.textContent = `Total: ${Utils.formatBytes(totalSize)}`;

          // Exibir ou ocultar opção de PowerPoint conforme regra de negócio
          if (allImages) {
            dom.downloadPptxBtn.classList.remove('hidden');
            dom.mobilePptxBtn.classList.remove('hidden');
            dom.pptxAspectContainer.classList.remove('hidden');
          } else {
            dom.downloadPptxBtn.classList.add('hidden');
            dom.mobilePptxBtn.classList.add('hidden');
            dom.pptxAspectContainer.classList.add('hidden');
          }

          // Renderizar cards individuais
          dom.fileListContainer.innerHTML = state.files
            .map((item, idx) => {
              const isFirst = idx === 0;
              const isLast = idx === count - 1;
              const pageText =
                item.pageCount === 1 ? '1 página' : `${item.pageCount} páginas`;

              return `
                <article
                  data-id="${item.id}"
                  class="group relative flex flex-col rounded-2xl bg-apple-card dark:bg-apple-darkCard border border-apple-border dark:border-apple-darkBorder shadow-apple-sm hover:shadow-apple-md transition-all duration-200 overflow-hidden cursor-grab active:cursor-grabbing animate-card-enter"
                >
                  <!-- Área da Miniatura -->
                  <div class="relative h-44 sm:h-48 bg-[#F5F5F7] dark:bg-apple-darkElevated flex items-center justify-center p-3 overflow-hidden border-b border-apple-border/60 dark:border-apple-darkBorder/60">
                    <!-- Badge de Ordem -->
                    <span
                      title="Posição na ordem de exportação"
                      class="absolute top-3 left-3 z-10 w-7 h-7 rounded-full bg-apple-blue text-white text-xs font-bold flex items-center justify-center shadow-sm tabular-nums"
                    >
                      ${idx + 1}
                    </span>

                    <!-- Badge de Formato -->
                    <span
                      class="absolute top-3 right-3 z-10 px-2 py-0.5 rounded-md text-[10px] font-bold tracking-wider uppercase bg-black/65 text-white backdrop-blur-sm"
                    >
                      ${Utils.escapeHtml(item.formatLabel)}
                    </span>

                    <img
                      src="${item.thumbnailUrl}"
                      alt="Prévia de ${Utils.escapeHtml(item.name)}"
                      loading="lazy"
                      class="max-h-full max-w-full object-contain rounded-lg shadow-sm pointer-events-none select-none transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  </div>

                  <!-- Informações e Controles do Card -->
                  <div class="p-3.5 sm:p-4 flex-1 flex flex-col justify-between gap-3">
                    <div class="min-w-0">
                      <h4
                        title="${Utils.escapeHtml(item.name)}"
                        class="text-sm font-semibold text-apple-text dark:text-[#F5F5F7] truncate"
                      >
                        ${Utils.escapeHtml(item.name)}
                      </h4>
                      <p class="text-xs text-apple-secondary mt-0.5 flex items-center gap-1.5">
                        <span>${Utils.formatBytes(item.size)}</span>
                        <span>•</span>
                        <span>${pageText}</span>
                      </p>
                    </div>

                    <!-- Barra de Ações do Card (Área de toque >= 36px, sem sobrepor miniatura) -->
                    <div class="flex items-center justify-between gap-1.5 pt-2.5 border-t border-apple-border/60 dark:border-apple-darkBorder/60">
                      <div class="flex items-center gap-1">
                        <button
                          type="button"
                          data-action="move-up"
                          data-index="${idx}"
                          ${isFirst ? 'disabled' : ''}
                          title="Mover para antes"
                          aria-label="Mover arquivo para posição anterior"
                          class="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-xl text-apple-secondary hover:text-apple-text dark:hover:text-white hover:bg-[#F5F5F7] dark:hover:bg-apple-darkElevated disabled:opacity-30 disabled:pointer-events-none transition-colors"
                        >
                          <i data-lucide="arrow-left" class="w-4 h-4"></i>
                        </button>
                        <button
                          type="button"
                          data-action="move-down"
                          data-index="${idx}"
                          ${isLast ? 'disabled' : ''}
                          title="Mover para depois"
                          aria-label="Mover arquivo para próxima posição"
                          class="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-xl text-apple-secondary hover:text-apple-text dark:hover:text-white hover:bg-[#F5F5F7] dark:hover:bg-apple-darkElevated disabled:opacity-30 disabled:pointer-events-none transition-colors"
                        >
                          <i data-lucide="arrow-right" class="w-4 h-4"></i>
                        </button>
                      </div>

                      <div class="flex items-center gap-1.5">
                        <button
                          type="button"
                          data-action="preview"
                          data-id="${item.id}"
                          title="Visualizar arquivo ampliado"
                          aria-label="Visualizar ${Utils.escapeHtml(item.name)} ampliado"
                          class="min-h-[36px] min-w-[36px] px-2.5 inline-flex items-center justify-center gap-1 rounded-xl text-xs font-medium text-apple-text dark:text-[#F5F5F7] bg-[#F5F5F7] dark:bg-apple-darkElevated hover:bg-gray-200/80 dark:hover:bg-[#3A3A3C] transition-colors"
                        >
                          <i data-lucide="eye" class="w-3.5 h-3.5 text-apple-blue"></i>
                          <span class="hidden xs:inline sm:hidden lg:inline">Ver</span>
                        </button>

                        <button
                          type="button"
                          data-action="remove"
                          data-id="${item.id}"
                          title="Remover arquivo"
                          aria-label="Remover ${Utils.escapeHtml(item.name)}"
                          class="min-h-[36px] min-w-[36px] px-2.5 inline-flex items-center justify-center gap-1 rounded-xl text-xs font-medium text-apple-error hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
                        >
                          <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                          <span>Remover</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              `;
            })
            .join('');

          // Delegar eventos dos botões internos dos cards
          dom.fileListContainer.querySelectorAll('button[data-action]').forEach((btn) => {
            btn.addEventListener('click', (e) => {
              e.stopPropagation();
              const action = btn.dataset.action;
              if (action === 'remove') {
                this.removeFile(btn.dataset.id);
              } else if (action === 'preview') {
                PreviewModal.open(btn.dataset.id);
              } else if (action === 'move-up') {
                this.moveFile(Number(btn.dataset.index), -1);
              } else if (action === 'move-down') {
                this.moveFile(Number(btn.dataset.index), 1);
              }
            });
          });

          if (window.lucide) {
            window.lucide.createIcons({ root: dom.fileListContainer });
          }
        },
      };

      // Inicializar aplicação após carregamento do DOM
      document.addEventListener('DOMContentLoaded', () => {
        ThemeManager.init();
        UIController.init();
      });
    })();
