(function () {
    'use strict';

    /**
     * script.js
     * MGL | Loja Virtual - Front-end logic
     * - Organiza funções por responsabilidade (storage, produtos, carrinho, modal, auth, admin, eventos)
     * - Comentários e JSDoc para facilitar leitura e manutenção (trabalho acadêmico)
     *
     * Observação: a persistência é feita via localStorage por simplicidade (demo/cliente).
     */

    // Encapsula todo o código para evitar poluição do escopo global

    // --- Configurações gerais ---
    // Credenciais de administrador removidas do front-end por segurança.
    // Para habilitar um login mestre em ambiente de produção, implemente no servidor.

    // Estado para acessibilidade do modal
    let _lastFocusedElement = null;
    let _modalKeydownHandler = null;

    /**
     * Credenciais mestres (apenas para  trabalho de faculdade).
     * 
     */
    const ADMIN_CREDENTIALS = {
        email: 'admin@mgl.com',
        password: 'admin123'
    };

    // --- Helpers de storage ---

    /**
     * Retorna o usuário registrado no localStorage.
     * @returns {{name:string,email:string,password:string}|null}
     */
    function getRegisteredUser() {
        const user = localStorage.getItem('mgl_user');
        return user ? JSON.parse(user) : null;
    }

    /**
     * Salva o usuário registrado no localStorage.
     * @param {{name:string,email:string,password:string}} user
     */
    function setRegisteredUser(user) {
        localStorage.setItem('mgl_user', JSON.stringify(user));
    }

    /**
     * Marca sessão de administrador no armazenamento local (apenas sinalização).
     * @param {boolean} value
     */
    function setAdminSession(value) {
        localStorage.setItem('mgl_admin', value ? 'true' : 'false');
    }

    /**
     * Verifica se a sessão administrativa está ativa.
     * @returns {boolean}
     */
    function isAdminLoggedIn() {
        return localStorage.getItem('mgl_admin') === 'true';
    }

    /**
     * Recupera a lista de produtos do localStorage.
     * Normaliza entradas sem `id` atribuindo um identificador único.
     * @returns {Array<{id:string,name:string,description:string,price:string,image:string}>}
     */
    function getProducts() {
        const products = localStorage.getItem('mgl_products');
        if (!products) return [];

        const parsed = JSON.parse(products);
        const normalized = parsed.map(product => {
            if (product.id) return product;
            return Object.assign({}, product, { id: Date.now().toString() + Math.random().toString(36).slice(2) });
        });

        const needsSave = normalized.some((product, index) => !parsed[index] || parsed[index].id !== product.id);
        if (needsSave) setProducts(normalized);

        return normalized;
    }

    function setProducts(products) {
        localStorage.setItem('mgl_products', JSON.stringify(products));
    }

    function getCart() {
        const cart = localStorage.getItem('mgl_cart');
        return cart ? JSON.parse(cart) : [];
    }

    function setCart(cart) {
        localStorage.setItem('mgl_cart', JSON.stringify(cart));
    }

    // --- Carrinho ---

    /**
     * Adiciona um produto ao carrinho (armazenado em localStorage).
     * Atualiza a UI e mostra feedback próximo ao botão que acionou a ação.
     * @param {string} productId
     * @param {HTMLElement} triggerElement
     */
    function addToCart(productId, triggerElement) {
        console.log('addToCart called with', productId, 'triggerElement=', triggerElement);
        const cart = getCart();
        const existingItem = cart.find(item => item.productId === productId);
        if (existingItem) existingItem.quantity += 1; else cart.push({ productId, quantity: 1 });
        setCart(cart);
        console.log('cart updated:', cart);

        // Se o triggerElement não foi passado (ex.: delegação falhou), tenta localizar o botão por data attribute
        let btn = triggerElement;
        if (!btn) {
            btn = document.querySelector(`.add-cart-button[data-product-id="${productId}"]`);
            console.log('fallback button lookup ->', btn);
        }

        showCartFeedback(btn, 'Produto adicionado ao carrinho com sucesso!');
        renderCart();
    }

    /**
     * Exibe uma mensagem de feedback ao lado do botão do produto.
     * @param {HTMLElement} button
     * @param {string} message
     */
    function showCartFeedback(button, message) {
        if (!button) return;
        const card = button.closest('.produto');
        if (!card) return;
        let feedback = card.querySelector('.cart-feedback');
        if (!feedback) {
            feedback = document.createElement('p');
            feedback.className = 'form-feedback cart-feedback';
            button.insertAdjacentElement('afterend', feedback);
        }
        feedback.textContent = message;
        feedback.classList.remove('error', 'success');
        feedback.classList.add('success');
        setTimeout(() => {
            if (feedback.textContent === message) feedback.textContent = '';
        }, 2500);
    }

    /**
     * Altera a quantidade de um item no carrinho.
     * @param {string} productId
     * @param {number} delta
     */
    function changeCartQuantity(productId, delta) {
        const cart = getCart();
        const item = cart.find(entry => entry.productId === productId);
        if (!item) return;
        item.quantity += delta;
        if (item.quantity <= 0) {
            removeFromCart(productId);
            return;
        }
        setCart(cart);
        renderCart();
    }
    /**
     * Remove um produto do carrinho e atualiza a visualização.
     * @param {string} productId
     */
    function removeFromCart(productId) {
        const cart = getCart().filter(item => item.productId !== productId);
        setCart(cart);
        renderCart();
    }

    // --- Renderização do Carrinho (UI) ---
    /**
     * Renderiza o conteúdo do carrinho dentro do elemento #cartList.
     * Caso a página não possua #cartList, a função é no-op.
     */
    function renderCart() {
        const cartList = document.getElementById('cartList');
        if (!cartList) return;

        const cart = getCart();
        if (cart.length === 0) {
            cartList.innerHTML = '<p>Seu carrinho está vazio.</p>';
            return;
        }

        let total = 0;
        const itemsHtml = cart.map(item => {
            const product = getProductById(item.productId);
            if (!product) return '';
            total += Number(product.price) * item.quantity;
            return `
            <article class="cart-item">
                <img src="${product.image}" alt="${product.name}" loading="lazy">
                <div>
                    <h3>${product.name}</h3>
                    <p>Preço: R$ ${Number(product.price).toFixed(2).replace('.', ',')}</p>
                    <p>Quantidade: ${item.quantity}</p>
                    <div class="cart-controls">
                        <button type="button" class="button secondary" data-action="decrease" data-product-id="${product.id}">-</button>
                        <button type="button" class="button secondary" data-action="increase" data-product-id="${product.id}">+</button>
                        <button type="button" class="button danger" data-action="remove" data-product-id="${product.id}">Remover</button>
                    </div>
                    <p>Subtotal: R$ ${Number(product.price * item.quantity).toFixed(2).replace('.', ',')}</p>
                </div>
            </article>
        `;
        }).join('');

        const summaryRows = cart.map(item => {
            const product = getProductById(item.productId);
            if (!product) return '';
            return `
            <tr>
                <td>${product.name}</td>
                <td>${item.quantity}</td>
                <td>R$ ${Number(product.price * item.quantity).toFixed(2).replace('.', ',')}</td>
            </tr>
        `;
        }).join('');

        cartList.innerHTML = `
        <div class="cart-layout">
            <div class="cart-items">
                ${itemsHtml}
            </div>
            <aside class="cart-summary">
                <div class="summary-card">
                    <h2>Resumo do pedido</h2>
                    <table class="summary-table">
                        <thead>
                            <tr>
                                <th>Produto</th>
                                <th>Qtd</th>
                                <th>Subtotal</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${summaryRows}
                        </tbody>
                    </table>
                    <div class="summary-total">
                        <span>Total</span>
                        <strong>R$ ${total.toFixed(2).replace('.', ',')}</strong>
                    </div>
                </div>
            </aside>
        </div>
    `;
    }

    // --- Feedbacks (localStorage) ---
    /**
     * Recupera os feedbacks armazenados localmente.
     * @returns {Array<{id:string,date:string,name:string,email:string,message:string}>}
     */
    function getFeedbacks() {
        const feedbacks = localStorage.getItem('mgl_feedbacks');
        return feedbacks ? JSON.parse(feedbacks) : [];
    }

    /**
     * Salva os feedbacks no localStorage.
     * @param {Array} feedbacks
     */
    function setFeedbacks(feedbacks) {
        localStorage.setItem('mgl_feedbacks', JSON.stringify(feedbacks));
    }

    /**
     * Adiciona um novo feedback ao armazenamento local.
     * @param {{name:string,email:string,message:string}} entry
     */
    function addFeedback(entry) {
        const feedbacks = getFeedbacks();
        feedbacks.push({ id: Date.now().toString(), date: new Date().toLocaleString(), ...entry });
        setFeedbacks(feedbacks);
    }

    /**
     * Renderiza a lista de feedbacks na área administrativa (#feedbackList).
     */
    function renderFeedbacks() {
        const feedbackList = document.getElementById('feedbackList');
        if (!feedbackList) return;

        const feedbacks = getFeedbacks();
        feedbackList.innerHTML = '';

        if (feedbacks.length === 0) {
            feedbackList.innerHTML = '<p>Nenhum feedback recebido ainda.</p>';
            return;
        }

        feedbacks.reverse().forEach(feedback => {
            const item = document.createElement('article');
            item.className = 'feedback-item';
            item.innerHTML = `
            <strong>${feedback.name}</strong> <span>${feedback.date}</span>
            <p>${feedback.message}</p>
            <small>${feedback.email}</small>
        `;
            feedbackList.appendChild(item);
        });
    }

    /**
     * Mostra mensagem de feedback em um elemento identificado por `id`.
     * @param {string} id
     * @param {string} message
     * @param {'error'|'success'} [type='error']
     */
    function showFeedback(id, message, type = 'error') {
        const el = document.getElementById(id);
        if (!el) return;
        el.textContent = message;
        el.classList.remove('error', 'success');
        el.classList.add(type);
    }

    // --- Produtos (renderização e buscadores) ---
    /**
     * Renderiza as cartas de produtos na área #productList.
     * Cria elementos dinamicamente a partir dos dados em localStorage.
     */
    function renderProducts() {
        const productList = document.getElementById('productList');
        if (!productList) return;

        const products = getProducts();
        productList.innerHTML = '';

        if (products.length === 0) {
            productList.innerHTML = '<p>Não há produtos cadastrados ainda.</p>';
            return;
        }

        products.forEach(product => {
            const card = document.createElement('article');
            card.className = 'produto';
            card.dataset.id = product.id;
            card.innerHTML = `
            <button type="button" class="product-card-button" aria-label="Abrir detalhes de ${product.name}">
                <img src="${product.image}" alt="${product.name}" class="card-image" loading="lazy">
                <div class="product-card-body">
                    <div class="product-card-title">
                        <h3>${product.name}</h3>
                        <span>R$ ${Number(product.price).toFixed(2).replace('.', ',')}</span>
                    </div>
                    <p>${product.description}</p>
                </div>
            </button>
            <button type="button" class="button add-cart-button" data-product-id="${product.id}">
                Adicionar ao carrinho
            </button>
            <p class="form-feedback cart-feedback"></p>
        `;

            productList.appendChild(card);

            // Garantia adicional: associar listener direto ao botão "Adicionar ao carrinho"
            const directBtn = card.querySelector('.add-cart-button');
            if (directBtn) {
                directBtn.addEventListener('click', () => {
                    console.log('direct add-cart-button clicked', directBtn.dataset.productId);
                    const pid = directBtn.dataset.productId;
                    if (pid) addToCart(pid, directBtn);
                });
            }
        });
    }

    /**
     * Busca um produto por id.
     * @param {string} id
     * @returns {(object|null)} produto ou null
     */
    function getProductById(id) {
        const products = getProducts();
        return products.find(product => product.id === id) || null;
    }

    // --- Modal de produto (acessibilidade e UI) ---
    /**
     * Abre o modal de visualização do produto e instala o trap de foco.
     * @param {string} id
     */
    function openProductModal(id) {
        const product = getProductById(id);
        const modal = document.getElementById('productModal');
        if (!product || !modal) return;
        const modalImage = modal.querySelector('.modal-image');
        modalImage.src = product.image;
        modalImage.alt = product.name;
        modalImage.setAttribute('loading', 'lazy');
        modal.querySelector('#modalProductName').textContent = product.name;
        modal.querySelector('#modalProductDesc').textContent = product.description;
        modal.querySelector('#modalProductPrice').textContent = `R$ ${Number(product.price).toFixed(2).replace('.', ',')} `;
        modal.dataset.currentId = id;

        const editButton = modal.querySelector('#modalEditButton');
        const deleteButton = modal.querySelector('#modalDeleteButton');
        if (isAdminLoggedIn()) {
            editButton.classList.remove('hidden');
            deleteButton.classList.remove('hidden');
        } else {
            editButton.classList.add('hidden');
            deleteButton.classList.add('hidden');
        }

        modal.querySelector('.modal-view').classList.remove('hidden');
        modal.querySelector('#modalEditForm').classList.add('hidden');

        // Gerenciamento de foco para acessibilidade
        _lastFocusedElement = document.activeElement;
        modal.classList.remove('hidden');
        trapModalFocus(modal);
    }

    /**
     * Fecha o modal de produto e restaura foco.
     */
    function closeProductModal() {
        const modal = document.getElementById('productModal');
        if (!modal) return;
        modal.classList.add('hidden');
        releaseModalFocus();
    }

    /**
     * Mantém o foco dentro do modal enquanto ele estiver aberto.
     * @param {HTMLElement} modal
     */
    function trapModalFocus(modal) {
        const focusableSelector = 'a[href], button:not([disabled]), textarea, input:not([type="hidden"]), select, [tabindex]:not([tabindex="-1"])';
        const nodes = Array.from(modal.querySelectorAll(focusableSelector)).filter(el => el.offsetParent !== null);
        if (nodes.length === 0) return;
        const first = nodes[0];
        const last = nodes[nodes.length - 1];
        first.focus();

        _modalKeydownHandler = function (e) {
            if (e.key === 'Escape') {
                closeProductModal();
                return;
            }
            if (e.key === 'Tab') {
                if (e.shiftKey) {
                    if (document.activeElement === first) {
                        e.preventDefault();
                        last.focus();
                    }
                } else {
                    if (document.activeElement === last) {
                        e.preventDefault();
                        first.focus();
                    }
                }
            }
        };

        document.addEventListener('keydown', _modalKeydownHandler);
    }

    /**
     * Remove o trap de foco e restaura o foco ao elemento que estava ativo.
     */
    function releaseModalFocus() {
        if (_modalKeydownHandler) document.removeEventListener('keydown', _modalKeydownHandler);
        _modalKeydownHandler = null;
        if (_lastFocusedElement && typeof _lastFocusedElement.focus === 'function') {
            _lastFocusedElement.focus();
        }
        _lastFocusedElement = null;
    }

    // --- Produtos: atualização/exclusão ---
    /**
     * Atualiza os dados de um produto já cadastrado.
     * @param {string} id
     * @param {{name?:string,description?:string,price?:string}} updatedProduct
     */
    function updateProduct(id, updatedProduct) {
        const products = getProducts();
        const index = products.findIndex(product => product.id === id);
        if (index === -1) return;
        products[index] = { ...products[index], ...updatedProduct };
        setProducts(products);
    }

    /**
     * Remove um produto por id do armazenamento.
     * @param {string} id
     */
    function deleteProduct(id) {
        const products = getProducts();
        const filteredProducts = products.filter(product => product.id !== id);
        setProducts(filteredProducts);
    }

    // --- Autenticação (simples, front-end) ---
    /**
     * Inicializa o formulário de login na página `login.html`.
     * Observação: autenticação aqui é apenas para demonstração local.
     */
    function handleLogin() {
        const loginForm = document.getElementById('loginForm');
        if (!loginForm) return;

        loginForm.addEventListener('submit', event => {
            event.preventDefault();
            const userInput = loginForm.loginUser.value.trim();
            const passwordInput = loginForm.loginPassword.value.trim();
            // Verifica credenciais mestre (admin) definidas em `ADMIN_CREDENTIALS`
            if (userInput === ADMIN_CREDENTIALS.email && passwordInput === ADMIN_CREDENTIALS.password) {
                setAdminSession(true);
                showFeedback('loginFeedback', 'Login mestre efetuado! Redirecionando para a loja...', 'success');
                loginForm.reset();
                setTimeout(() => {
                    window.location.href = 'index.html';
                }, 800);
                return;
            }

            const user = getRegisteredUser();
            if (!user) {
                showFeedback('loginFeedback', 'Nenhum usuário cadastrado ainda.', 'error');
                return;
            }

            if ((userInput === user.email || userInput === user.name) && passwordInput === user.password) {
                setAdminSession(false);
                showFeedback('loginFeedback', 'Login bem-sucedido! Você pode prosseguir.', 'success');
                loginForm.reset();
            } else {
                showFeedback('loginFeedback', 'Usuário ou senha incorretos.', 'error');
            }
        });
    }

    /**
     * Inicializa o formulário de registro na página `cadastro.html`.
     */
    function handleRegister() {
        const registerForm = document.getElementById('registerForm');
        if (!registerForm) return;

        registerForm.addEventListener('submit', event => {
            event.preventDefault();
            const name = registerForm.registerName.value.trim();
            const email = registerForm.registerEmail.value.trim();
            const password = registerForm.registerPassword.value.trim();

            if (!name || !email || !password) {
                showFeedback('registerFeedback', 'Preencha todos os campos.', 'error');
                return;
            }

            if (password.length < 6) {
                showFeedback('registerFeedback', 'A senha precisa ter pelo menos 6 caracteres.', 'error');
                return;
            }

            if (email === ADMIN_CREDENTIALS.email) {
                showFeedback('registerFeedback', 'Este e-mail é reservado para o login mestre.', 'error');
                return;
            }

            setRegisteredUser({ name, email, password });
            showFeedback('registerFeedback', 'Cadastro realizado! Faça login em seguida.', 'success');
            registerForm.reset();
        });
    }

    // --- Administração (painel) ---
    /**
     * Mostra ou esconde o painel de administração de acordo com a sessão.
     */
    function toggleAdminPanel() {
        const adminPanel = document.getElementById('admin-panel');
        const adminForm = document.getElementById('adminForm');
        if (!adminPanel || !adminForm) return;

        if (isAdminLoggedIn()) {
            adminPanel.classList.remove('hidden');
            adminForm.querySelectorAll('input, button').forEach(el => el.removeAttribute('disabled'));
            showFeedback('adminFeedback', 'Você está logado como administrador. Adicione produtos abaixo.', 'success');
            renderFeedbacks();
        } else {
            adminPanel.classList.add('hidden');
            adminForm.querySelectorAll('input, button').forEach(el => el.setAttribute('disabled', ''));
        }
    }

    /**
     * Lê um arquivo de imagem e retorna um DataURL (base64).
     * Útil para armazenar imagens localmente em demos.
     * @param {File} file
     * @returns {Promise<string>}
     */
    function readImageAsDataURL(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = () => reject(reader.error);
            reader.readAsDataURL(file);
        });
    }

    /**
     * Inicializa handlers do painel administrativo (upload e cadastro de produtos).
     */
    function handleAdmin() {
        const adminForm = document.getElementById('adminForm');
        const fileUploadText = document.getElementById('fileUploadText');
        const fileInput = document.getElementById('productImage');
        if (!adminForm || !fileUploadText || !fileInput) return;

        function updateFileText() {
            const file = fileInput.files[0];
            fileUploadText.textContent = file ? file.name : 'Nenhum arquivo escolhido';
        }

        fileInput.addEventListener('change', updateFileText);

        toggleAdminPanel();

        if (!isAdminLoggedIn()) {
            return;
        }

        adminForm.addEventListener('submit', async event => {
            event.preventDefault();
            const name = adminForm.productName.value.trim();
            const description = adminForm.productDescription.value.trim();
            const price = adminForm.productPrice.value.trim();
            const imageFile = fileInput.files[0];

            if (!name || !description || !price || !imageFile) {
                showFeedback('adminFeedback', 'Preencha todos os campos do produto.', 'error');
                return;
            }

            try {
                const image = await readImageAsDataURL(imageFile);
                const products = getProducts();
                products.push({ id: Date.now().toString(), name, description, price, image });
                setProducts(products);

                showFeedback('adminFeedback', 'Produto adicionado com sucesso!', 'success');
                adminForm.reset();
                updateFileText();
                renderProducts();
            } catch (error) {
                showFeedback('adminFeedback', 'Não foi possível carregar a imagem. Tente novamente.', 'error');
            }
        });
    }

    // --- Contato/Feedback ---
    /**
     * Inicializa a validação do formulário de contato na página `feedback.html`.
     */
    function handleContactForm() {
        const contactForm = document.getElementById('contactForm');
        const feedback = document.getElementById('contactFeedback');
        if (!contactForm || !feedback) return;

        contactForm.addEventListener('submit', event => {
            event.preventDefault();
            const name = contactForm.contactName.value.trim();
            const email = contactForm.contactEmail.value.trim();
            const message = contactForm.contactMessage.value.trim();

            if (!name || !email || !message) {
                feedback.textContent = 'Por favor, preencha todos os campos.';
                feedback.classList.remove('success');
                feedback.classList.add('error');
                return;
            }

            addFeedback({ name, email, message });
            feedback.textContent = 'Feedback enviado com sucesso! Obrigado pelo seu retorno.';
            feedback.classList.remove('error');
            feedback.classList.add('success');
            contactForm.reset();

            const feedbackList = document.getElementById('feedbackList');
            if (feedbackList) {
                renderFeedbacks();
            }
        });
    }

    // --- Eventos do produto e modal ---
    /**
     * Configura delegação de eventos para a lista de produtos e controles do modal.
     * Usa event delegation para evitar handlers inline.
     */
    function handleProductModalEvents() {
        const productList = document.getElementById('productList');
        const modal = document.getElementById('productModal');
        const closeButton = document.getElementById('modalClose');
        const editButton = document.getElementById('modalEditButton');
        const deleteButton = document.getElementById('modalDeleteButton');
        const cancelEdit = document.getElementById('modalCancelEdit');
        const editForm = document.getElementById('modalEditForm');
        const modalEditFeedback = document.getElementById('modalEditFeedback');

        if (productList) {
            productList.addEventListener('click', event => {
                const addBtn = event.target.closest('.add-cart-button');
                if (addBtn) {
                    const pid = addBtn.dataset.productId;
                    if (pid) addToCart(pid, addBtn);
                    return;
                }
                const card = event.target.closest('.produto');
                if (!card) return;
                openProductModal(card.dataset.id);
            });
        }

        // Delegação para controles do carrinho (a página carrinho.html contém #cartList)
        const cartListEl = document.getElementById('cartList');
        if (cartListEl) {
            cartListEl.addEventListener('click', event => {
                const btn = event.target.closest('button[data-action]');
                if (!btn) return;
                const action = btn.dataset.action;
                const pid = btn.dataset.productId;
                if (!pid) return;
                if (action === 'decrease') changeCartQuantity(pid, -1);
                if (action === 'increase') changeCartQuantity(pid, 1);
                if (action === 'remove') removeFromCart(pid);
            });
        }

        if (closeButton) {
            closeButton.addEventListener('click', closeProductModal);
        }

        if (modal) {
            modal.addEventListener('click', event => {
                if (event.target === modal) {
                    closeProductModal();
                }
            });
        }

        if (editButton) {
            editButton.addEventListener('click', () => {
                const modalElement = document.getElementById('productModal');
                const currentId = modalElement.dataset.currentId;
                const product = getProductById(currentId);
                if (!product) return;
                editForm.classList.remove('hidden');
                modal.querySelector('.modal-view').classList.add('hidden');
                modalEditFeedback.textContent = '';
                editForm.editName.value = product.name;
                editForm.editDescription.value = product.description;
                editForm.editPrice.value = product.price;
            });
        }

        if (deleteButton) {
            deleteButton.addEventListener('click', () => {
                const modalElement = document.getElementById('productModal');
                const currentId = modalElement.dataset.currentId;
                if (!currentId || !window.confirm('Deseja realmente excluir este produto?')) return;
                deleteProduct(currentId);
                renderProducts();
                closeProductModal();
            });
        }

        if (cancelEdit) {
            cancelEdit.addEventListener('click', () => {
                editForm.classList.add('hidden');
                modal.querySelector('.modal-view').classList.remove('hidden');
            });
        }

        if (editForm) {
            editForm.addEventListener('submit', event => {
                event.preventDefault();
                const modalElement = document.getElementById('productModal');
                const currentId = modalElement.dataset.currentId;
                const updatedName = editForm.editName.value.trim();
                const updatedDescription = editForm.editDescription.value.trim();
                const updatedPrice = editForm.editPrice.value.trim();

                if (!updatedName || !updatedDescription || !updatedPrice) {
                    modalEditFeedback.textContent = 'Preencha todos os campos para salvar.';
                    modalEditFeedback.classList.add('error');
                    return;
                }

                updateProduct(currentId, {
                    name: updatedName,
                    description: updatedDescription,
                    price: updatedPrice,
                });

                renderProducts();
                openProductModal(currentId);
            });
        }
    }

    // --- Navegação móvel ---
    /**
     * Configura o botão hamburger e alterna a visibilidade do menu em telas pequenas.
     */
    function handleMobileNav() {
        const navToggle = document.querySelector('.nav-toggle');
        const mainNav = document.getElementById('mainNav');
        if (!navToggle || !mainNav) return;

        navToggle.addEventListener('click', () => {
            const isOpen = mainNav.classList.toggle('show');
            navToggle.classList.toggle('open', isOpen);
            navToggle.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
        });
    }

    document.addEventListener('DOMContentLoaded', () => {
        handleLogin();
        handleRegister();
        handleAdmin();
        renderProducts();
        handleProductModalEvents();
        handleContactForm();
        handleMobileNav();
        renderCart();
    });

})();