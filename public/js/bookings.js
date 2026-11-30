document.addEventListener('DOMContentLoaded', () => {
    const tableBody = document.getElementById('bookings-table-body');
    const loading = document.getElementById('bookings-loading');
    const error = document.getElementById('bookings-error');
    const empty = document.getElementById('bookings-empty');
    const feedback = document.getElementById('bookings-feedback');
    const editForm = document.getElementById('edit-booking-form');
    const editIdInput = document.getElementById('edit-booking-id');
    const editIdLabel = document.getElementById('edit-booking-id-label');
    const editDayInput = document.getElementById('edit-selected-day');
    const editClassInput = document.getElementById('edit-ticket-class');
    const cancelEditBtn = document.getElementById('cancel-edit-booking');

    if (!tableBody) {
        return;
    }

    let currentBookings = [];

    function showFeedback(message) {
        if (!feedback) return;
        feedback.textContent = message;
        feedback.hidden = false;
    }

    function openEditForm(booking) {
        editIdInput.value = booking.id;
        editIdLabel.textContent = booking.id;
        editDayInput.value = booking.selectedDay ?? '';
        editClassInput.value = booking.ticketClass ?? '';
        editForm.hidden = false;
        editDayInput.focus();
    }

    function closeEditForm() {
        editForm.hidden = true;
        editIdInput.value = '';
        editIdLabel.textContent = '';
        editForm.reset();
    }

    async function handleDeleteBooking(bookingId) {
        error.hidden = true;

        try {
            const response = await fetch(`/api/bookings/${encodeURIComponent(bookingId)}`, {
                method: 'DELETE'
            });
            let data = {};
            try {
              data = await response.json();
            } catch {
              data = {};
            }
            if (!response.ok) {
                throw new Error(data.error || `Failed to delete booking (${response.status})`);
            }
            if (editIdInput.value === bookingId) {
                closeEditForm();
            }
            await loadBookings();
            showFeedback(`Booking ${bookingId} deleted.`);
        } catch (err) {
            error.hidden = false;
            error.textContent = err.message || 'Unable to delete booking right now.';
            console.error(err);
        }
    }

    function renderBookings(bookings) {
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

            const actionsCell = document.createElement('td');

            const editBtn = document.createElement('button');
            editBtn.type = 'button';
            editBtn.textContent = 'Edit';
            editBtn.addEventListener('click', () => openEditForm(booking));

            const deleteBtn = document.createElement('button');
            deleteBtn.type = 'button';
            deleteBtn.textContent = 'Delete';
            deleteBtn.addEventListener('click', () => handleDeleteBooking(booking.id));

            actionsCell.appendChild(editBtn);
            actionsCell.appendChild(deleteBtn);
            row.appendChild(actionsCell);

            tableBody.appendChild(row);
        });

        empty.hidden = bookings.length !== 0;
    }

    async function loadBookings() {
        loading.hidden = false;
        error.hidden = true;

        try {
            const response = await fetch('/api/bookings');
            if (!response.ok) {
                throw new Error(`Failed to load bookings (${response.status})`);
            }
            const payload = await response.json();
            if (!Array.isArray(payload.bookings)) {
                throw new Error('Booking API returned an invalid response');
            }

            currentBookings = payload.bookings;
            renderBookings(currentBookings);
        } catch (fetchError) {
            error.hidden = false;
            error.textContent = 'Unable to load bookings right now. Please try again in a moment.';
            console.error(fetchError);
        } finally {
            loading.hidden = true;
        }
    }

    editForm?.addEventListener('submit', async (event) => {
        event.preventDefault();
        error.hidden = true;

        const bookingId = editIdInput.value;
        const updates = {
            selectedDay: editDayInput.value.trim(),
            ticketClass: editClassInput.value.trim()
        };

        try {
            const response = await fetch(`/api/bookings/${encodeURIComponent(bookingId)}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(updates)
            });
          let data = {};
          try {
            data = await response.json();
          } catch {
            data = {};
          }
            
            if (!response.ok) {
                throw new Error(data.error || `Failed to update booking (${response.status})`);
            }

            closeEditForm();
            await loadBookings();
            showFeedback(`Booking ${bookingId} updated.`);
        } catch (err) {
            error.hidden = false;
            error.textContent = err.message || 'Unable to update booking right now.';
            console.error(err);
        }
    });

    cancelEditBtn?.addEventListener('click', closeEditForm);

    loadBookings();
});