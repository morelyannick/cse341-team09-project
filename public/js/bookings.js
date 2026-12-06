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

    if (!tableBody) {
        return;
    }

    let currentPage = 1;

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

    async function loadBookings(page = 1) {
        loading.hidden = false;
        error.hidden = true;

        try {
            const params = new URLSearchParams({
                page: String(page),
                limit: String(PAGE_SIZE)
            });
            const response = await fetch(`/api/bookings?${params.toString()}`);
            if (!response.ok) {
                throw new Error(`Failed to load bookings (${response.status})`);
            }
            const payload = await response.json();
            if (!Array.isArray(payload.bookings)) {
                throw new Error('Booking API returned an invalid response');
            }

            renderRows(payload.bookings);
            renderPagination(payload.pagination);
        } catch (fetchError) {
            error.hidden = false;
            error.textContent = 'Unable to load bookings right now. Please try again in a moment.';
            console.error(fetchError);
        } finally {
            loading.hidden = true;
        }
    }

    prevBtn?.addEventListener('click', () => {
        if (currentPage > 1) {
            loadBookings(currentPage - 1);
        }
    });

    nextBtn?.addEventListener('click', () => {
        loadBookings(currentPage + 1);
    });

    loadBookings(1);
});