const hookTrainsCatalog = () => {
    const listEl = document.getElementById('trains-list');
    const templateEl = document.getElementById('train-card-template');
    const loadingEl = document.getElementById('trains-loading');
    const errorEl = document.getElementById('trains-error');
    const paginationEl = document.getElementById('trains-pagination');
    const prevBtn = document.getElementById('trains-prev-btn');
    const nextBtn = document.getElementById('trains-next-btn');
    const pageInfoEl = document.getElementById('trains-page-info');
    const searchInput = document.getElementById('trains-search');
    const powerFilter = document.getElementById('trains-power-filter');
    const sortSelect = document.getElementById('trains-sort');

    if (!listEl || !templateEl) {
        return;
    }

    let currentPage = 1;
    const limit = 10;
    let searchDebounceTimer = null;

    const fetchAndRenderTrains = async (page = 1) => {
        if (loadingEl) {
            loadingEl.hidden = false;
        }
        if (errorEl) {
            errorEl.hidden = true;
        }

        try {
            const queryParams = new URLSearchParams();
            queryParams.set('page', page);
            queryParams.set('limit', limit);

            if (searchInput && searchInput.value.trim() !== '') {
                queryParams.set('q', searchInput.value.trim());
            }

            if (powerFilter && powerFilter.value !== '') {
                queryParams.set('powerSource', powerFilter.value);
            }

            if (sortSelect && sortSelect.value !== '') {
                const [sortField, sortOrder] = sortSelect.value.split(':');
                if (sortField) queryParams.set('sort', sortField);
                if (sortOrder) queryParams.set('order', sortOrder);
            }

            const response = await fetch(`/api/trains?${queryParams.toString()}`);
            if (!response.ok) {
                throw new Error(`Failed to load trains (${response.status})`);
            }

            const payload = await response.json();
            const trains = payload.trains || [];
            const pagination = payload.pagination || {
                page: 1,
                totalPages: 1,
                hasNextPage: false,
                hasPreviousPage: false,
                totalItems: trains.length
            };

            const fragment = document.createDocumentFragment();

            if (trains.length === 0) {
                const emptyNotice = document.createElement('div');
                emptyNotice.className = 'trains-state';
                emptyNotice.textContent = 'No trains found matching your search and filter criteria.';
                fragment.appendChild(emptyNotice);
            } else {
                trains.forEach((train) => {
                    const card = templateEl.content.cloneNode(true);
                    const imageEl = card.querySelector('[data-field="image"]');

                    imageEl.src = train.imageUrl;
                    imageEl.alt = train.imageAlt || `${train.name} train`;

                    card.querySelector('[data-field="name"]').textContent = train.name;
                    card.querySelector('[data-field="operator"]').textContent = train.operator;
                    card.querySelector('[data-field="type"]').textContent = train.type;
                    card.querySelector('[data-field="speed"]').textContent = `${train.maxSpeedKmh} km/h`;
                    card.querySelector('[data-field="seats"]').textContent = `${train.capacity} seats`;
                    card.querySelector('[data-field="power"]').textContent = train.powerSource;
                    card.querySelector('[data-field="description"]').textContent = train.description;
                    card.querySelector('[data-field="best-for"]').textContent = train.bestFor;

                    fragment.appendChild(card);
                });
            }

            listEl.replaceChildren(fragment);

            currentPage = pagination.page;

            if (pageInfoEl) {
                pageInfoEl.textContent = `Page ${pagination.page} of ${pagination.totalPages || 1} (${pagination.totalItems} trains)`;
            }

            if (prevBtn) {
                prevBtn.disabled = !pagination.hasPreviousPage;
            }

            if (nextBtn) {
                nextBtn.disabled = !pagination.hasNextPage;
            }

            if (paginationEl) {
                paginationEl.hidden = pagination.totalItems === 0;
            }

            if (loadingEl) {
                loadingEl.hidden = true;
            }
        } catch (error) {
            if (loadingEl) {
                loadingEl.hidden = true;
            }
            if (errorEl) {
                errorEl.hidden = false;
                errorEl.textContent = 'Unable to load trains right now. Please try again in a moment.';
            }
        }
    };

    if (prevBtn) {
        prevBtn.addEventListener('click', () => {
            if (currentPage > 1) {
                fetchAndRenderTrains(currentPage - 1);
            }
        });
    }

    if (nextBtn) {
        nextBtn.addEventListener('click', () => {
            fetchAndRenderTrains(currentPage + 1);
        });
    }

    if (searchInput) {
        searchInput.addEventListener('input', () => {
            clearTimeout(searchDebounceTimer);
            searchDebounceTimer = setTimeout(() => {
                fetchAndRenderTrains(1);
            }, 300);
        });
    }

    if (powerFilter) {
        powerFilter.addEventListener('change', () => {
            fetchAndRenderTrains(1);
        });
    }

    if (sortSelect) {
        sortSelect.addEventListener('change', () => {
            fetchAndRenderTrains(1);
        });
    }

    fetchAndRenderTrains(1);
};

const hookUserBookings = async () => {
    const listEl = document.getElementById('bookings-list');
    if (!listEl) {
        return;
    }

    const loadingEl = document.getElementById('bookings-loading');
    const errorEl = document.getElementById('bookings-error');
    const emptyEl = document.getElementById('bookings-empty');

    try {
        const response = await fetch('/api/bookings/me');
        if (!response.ok) {
            throw new Error(`Failed to load bookings (${response.status})`);
        }

        const { bookings } = await response.json();
        bookings.forEach((booking) => {
            const item = document.createElement('li');
            item.className = 'booking-card';

            const heading = document.createElement('h3');
            heading.textContent = `Booking ${booking.id}`;
            item.appendChild(heading);

            const details = document.createElement('p');
            details.textContent = `${booking.selectedDay || 'Travel date unavailable'} · ${booking.ticketClass || 'Ticket class unavailable'}`;
            item.appendChild(details);

            const passengers = document.createElement('p');
            passengers.textContent = `${booking.passengers?.length || 0} passenger(s)`;
            item.appendChild(passengers);
            listEl.appendChild(item);
        });

        emptyEl.hidden = bookings.length > 0;
    } catch (error) {
        errorEl.hidden = false;
        errorEl.textContent = 'Unable to load your bookings right now. Please try again later.';
    } finally {
        loadingEl.hidden = true;
    }
};

const hookUserAdmin = () => {
    const listEl = document.getElementById('users-list');
    if (!listEl) {
        return;
    }

    const loadingEl = document.getElementById('users-loading');
    const errorEl = document.getElementById('users-error');
    const emptyEl = document.getElementById('users-empty');
    const tableEl = document.getElementById('users-table');
    const paginationEl = document.getElementById('users-pagination');
    const pageInfoEl = document.getElementById('users-page-info');
    const previousButton = document.getElementById('users-previous');
    const nextButton = document.getElementById('users-next');
    const filterForm = document.getElementById('user-filters');
    const searchInput = document.getElementById('users-search');
    const roleSelect = document.getElementById('users-role-filter');
    const clearFiltersButton = document.getElementById('users-clear-filters');
    let currentPage = 1;
    let activeRole = 'all';
    let activeSearch = '';
    let totalPages = 0;
    let requestSequence = 0;
    let searchDebounce;

    const loadPage = async (page) => {
        const requestId = ++requestSequence;
        loadingEl.hidden = false;
        errorEl.hidden = true;
        previousButton.disabled = true;
        nextButton.disabled = true;

        try {
            const params = new URLSearchParams({ page: String(page), role: activeRole });
            if (activeSearch) {
                params.set('search', activeSearch);
            }

            const response = await fetch(`/api/users?${params}`);
            if (!response.ok) {
                throw new Error(`Failed to load users (${response.status})`);
            }

            const { metadata, data } = await response.json();
            if (requestId !== requestSequence) {
                return;
            }

            const fragment = document.createDocumentFragment();
            data.forEach((user) => {
                const row = document.createElement('tr');

                [user.displayName, user.username, user.email, user.role].forEach((value) => {
                    const cell = document.createElement('td');
                    cell.textContent = value || '-';
                    row.appendChild(cell);
                });

                const actionCell = document.createElement('td');

                const editButton = document.createElement('button');
                editButton.type = 'button';
                editButton.textContent = 'Edit';
                editButton.className = 'user-action-button';

                editButton.addEventListener('click', async () => {
                    const displayName = window.prompt('Enter the new display name:', user.displayName || '');
                    if (displayName === null) return;

                    const email = window.prompt('Enter the new email address:', user.email || '');
                    if (email === null) return;

                    try {
                        const response = await fetch(`/api/users/${encodeURIComponent(user._id)}`, {
                            method: 'PATCH',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ displayName, email })
                        });

                        const result = await response.json();
                        if (!response.ok) {
                            throw new Error(result.error || 'Unable to update user.');
                        }

                        errorEl.hidden = true;
                        errorEl.textContent = '';
                        await loadPage(currentPage);
                    } catch (error) {
                        errorEl.textContent = error.message;
                        errorEl.hidden = false;
                    }
                });

                const deleteButton = document.createElement('button');
                deleteButton.type = 'button';
                deleteButton.textContent = 'Delete';
                deleteButton.className = 'user-action-button user-delete-button';

                deleteButton.addEventListener('click', async () => {
                    if (!window.confirm(`Are you sure you want to delete ${user.displayName || 'this user'}?`)) {
                        return;
                    }

                    try {
                        const response = await fetch(`/api/users/${encodeURIComponent(user._id)}`, {
                            method: 'DELETE'
                        });

                        const result = await response.json();
                        if (!response.ok) {
                            throw new Error(result.error || 'Unable to delete user.');
                        }

                        errorEl.hidden = true;
                        errorEl.textContent = '';
                        await loadPage(currentPage);
                    } catch (error) {
                        errorEl.textContent = error.message;
                        errorEl.hidden = false;
                    }
                });

                actionCell.append(editButton, deleteButton);
                row.appendChild(actionCell);
                fragment.appendChild(row);
            });

            listEl.replaceChildren(fragment);
            currentPage = metadata.page;
            totalPages = metadata.totalPages;
            tableEl.hidden = data.length === 0;
            emptyEl.hidden = data.length > 0;
            paginationEl.hidden = false;
            pageInfoEl.textContent = `Page ${metadata.page} of ${Math.max(metadata.totalPages, 1)} · ${metadata.totalItems} users`;
            previousButton.disabled = metadata.page <= 1;
            nextButton.disabled = metadata.page >= metadata.totalPages;
        } catch (error) {
            if (requestId === requestSequence) {
                errorEl.textContent = 'Unable to load users right now. Please try again later.';
                errorEl.hidden = false;
            }
        } finally {
            if (requestId === requestSequence) {
                loadingEl.hidden = true;
            }
        }
    };

    const applyFilters = () => {
        window.clearTimeout(searchDebounce);
        activeRole = roleSelect.value;
        activeSearch = searchInput.value.trim();
        loadPage(1);
    };

    filterForm.addEventListener('submit', (event) => {
        event.preventDefault();
        applyFilters();
    });
    searchInput.addEventListener('input', () => {
        window.clearTimeout(searchDebounce);
        searchDebounce = window.setTimeout(applyFilters, 300);
    });
    roleSelect.addEventListener('change', applyFilters);
    clearFiltersButton.addEventListener('click', () => {
        searchInput.value = '';
        roleSelect.value = 'all';
        applyFilters();
    });
    previousButton.addEventListener('click', () => loadPage(currentPage - 1));
    nextButton.addEventListener('click', () => loadPage(currentPage + 1));
    loadPage(currentPage);
};

const hookPasswordVisibility = () => {
    const passwordInput = document.getElementById('password');
    const toggleButton = document.querySelector('.password-toggle');

    if (!passwordInput || !toggleButton) {
        return;
    }

    toggleButton.addEventListener('click', () => {
        const isVisible = passwordInput.type === 'text';
        passwordInput.type = isVisible ? 'password' : 'text';
        toggleButton.textContent = isVisible ? 'Show password' : 'Hide password';
    });
};

document.addEventListener('DOMContentLoaded', () => {
    hookTrainsCatalog();
    hookUserBookings();
    hookUserAdmin();
    hookPasswordVisibility();
});