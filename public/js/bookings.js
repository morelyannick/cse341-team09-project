document.addEventListener('DOMContentLoaded', () => {
    const PAGE_SIZE = 10;

    const tableBody = document.getElementById('bookings-table-body');
    const loading = document.getElementById('bookings-loading');
    const error = document.getElementById('bookings-error');
    const empty = document.getElementById('bookings-empty');
    const paginationNav = document.getElementById('bookings-pagination');
    const prevBtn = document.getElementById('bookings-prev-btn');
    const nextBtn = document.getElementById('bookings-next-btn');
    const pageInfo = document.getElementById('bookings-page-info');

    const filterForm = document.getElementById('bookings-filter-form');
    const ticketClassSelect = document.getElementById('filter-ticket-class');
    const startDateInput = document.getElementById('filter-start-date');
    const endDateInput = document.getElementById('filter-end-date');
    const resetBtn = document.getElementById('bookings-filter-reset-btn');

    if (!tableBody) {
        return;
    }

    let currentPage = 1;
    let activeFilters = {
        ticketClass: '',
        startDate: '',
        endDate: ''
    };

    function readFormFilters() {
        return {
            ticketClass: ticketClassSelect ? ticketClassSelect.value.trim() : '',
            startDate: startDateInput ? startDateInput.value.trim() : '',
            endDate: endDateInput ? endDateInput.value.trim() : ''
        };
    }

    function syncInputsFromFilters(filters = {}) {
        if (ticketClassSelect) {
            ticketClassSelect.value = filters.ticketClass ?? '';
        }
        if (startDateInput) {
            startDateInput.value = filters.startDate ?? '';
        }
        if (endDateInput) {
            endDateInput.value = filters.endDate ?? '';
        }
    }

    function renderRows(bookings) {
        tableBody.innerHTML = '';

        bookings.forEach((booking) => {
            const row = document.createElement('tr');
            const values = [
                booking.id,
                booking.tripId,
                booking.scheduleId,
                booking.selectedDay,
                booking.ticketClass,
                Array.isArray(booking.passengers) ? booking.passengers.length : 0,
                new Date(booking.createdAt).toLocaleString()
            ];
            values.forEach((value) => {
                const cell = document.createElement('td');
                cell.textContent = value ?? '';
                row.appendChild(cell);
            });
            tableBody.appendChild(row);
        });

        empty.hidden = bookings.length !== 0;
    }

    function renderPagination(pagination) {
        if (!paginationNav || !prevBtn || !nextBtn || !pageInfo) {
            return;
        }

        if (!pagination || pagination.totalPages <= 1) {
            paginationNav.hidden = true;
            return;
        }

        currentPage = pagination.page;
        paginationNav.hidden = false;
        pageInfo.textContent = `Page ${pagination.page} of ${pagination.totalPages}`;
        prevBtn.disabled = !pagination.hasPreviousPage;
        nextBtn.disabled = !pagination.hasNextPage;
    }

    async function loadBookings(page = 1, filters = activeFilters) {
        loading.hidden = false;
        error.hidden = true;

        try {
            const params = new URLSearchParams({
                page: String(page),
                limit: String(PAGE_SIZE)
            });

            if (filters.ticketClass) {
                params.set('ticketClass', filters.ticketClass);
            }
            if (filters.startDate) {
                params.set('startDate', filters.startDate);
            }
            if (filters.endDate) {
                params.set('endDate', filters.endDate);
            }

            const response = await fetch(`/api/bookings?${params.toString()}`);
            const payload = await response.json().catch(() => ({}));

            if (!response.ok) {
                const backendMessage = Array.isArray(payload.errors) && payload.errors.length > 0
                    ? payload.errors.join('. ')
                    : `Failed to load bookings (${response.status})`;
                throw new Error(backendMessage);
            }

            if (!Array.isArray(payload.bookings)) {
                throw new Error('Booking API returned an invalid response');
            }

            activeFilters = {
                ticketClass: filters.ticketClass || '',
                startDate: filters.startDate || '',
                endDate: filters.endDate || ''
            };

            renderRows(payload.bookings);
            renderPagination(payload.pagination);
        } catch (fetchError) {
            error.hidden = false;
            error.textContent = fetchError.message || 'Unable to load bookings right now. Please try again in a moment.';
            console.error(fetchError);
        } finally {
            loading.hidden = true;
        }
    }

    filterForm?.addEventListener('submit', (event) => {
        event.preventDefault();
        const nextFilters = readFormFilters();
        loadBookings(1, nextFilters);
    });

    resetBtn?.addEventListener('click', () => {
        const clearedFilters = {
            ticketClass: '',
            startDate: '',
            endDate: ''
        };
        syncInputsFromFilters(clearedFilters);
        loadBookings(1, clearedFilters);
    });

    prevBtn?.addEventListener('click', () => {
        if (currentPage > 1) {
            loadBookings(currentPage - 1, activeFilters);
        }
    });

    nextBtn?.addEventListener('click', () => {
        loadBookings(currentPage + 1, activeFilters);
    });

    loadBookings(1, activeFilters);
});