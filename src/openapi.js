import pkg from '../package.json' with { type: 'json' };

const openApiDocument = {
    openapi: '3.0.3',
    info: {
        title: 'Kizuna Rail API',
        version: pkg.version,
        description: 'API documentation for Kizuna Rail.'
    },
    servers: [{ url: '/' }],
    tags: [
        { name: 'Trains' },
        { name: 'Bookings' },
        { name: 'Users' }
    ],
    paths: {
        '/api/trains': {
            get: {
                tags: ['Trains'],
                summary: 'List trains',
                operationId: 'listTrains',
                responses: {
                    200: {
                        description: 'Trains retrieved successfully.',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    required: ['trains'],
                                    properties: {
                                        trains: {
                                            type: 'array',
                                            items: { $ref: '#/components/schemas/Train' }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        },
        '/api/bookings/me': {
            get: {
                tags: ['Bookings'],
                summary: 'List bookings for the signed-in user',
                operationId: 'listMyBookings',
                security: [{ sessionCookie: [] }],
                responses: {
                    200: {
                        description: 'Bookings retrieved successfully.',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    required: ['bookings'],
                                    properties: {
                                        bookings: {
                                            type: 'array',
                                            items: { $ref: '#/components/schemas/Booking' }
                                        }
                                    }
                                }
                            }
                        }
                    },
                    302: { description: 'Redirected to login when not authenticated.' }
                }
            }
        },
        '/api/bookings': {
            get: {
                tags: ['Bookings'],
                summary: 'List bookings available to the signed-in user',
                description: 'Administrators receive all bookings. Standard users receive bookings containing a passenger with their account email.',
                operationId: 'listBookings',
                security: [{ sessionCookie: [] }],
                parameters: [
                    {
                        name: 'page',
                        in: 'query',
                        description: 'One-based page number. Each page contains up to 10 bookings.',
                        required: false,
                        schema: { type: 'integer', minimum: 1, default: 1 }
                    },
                    {
                        name: 'ticketClass',
                        in: 'query',
                        description: 'Filter bookings by ticket class.',
                        required: false,
                        schema: { type: 'string' }
                    },
                    {
                        name: 'date',
                        in: 'query',
                        description: 'Filter by booking creation date in UTC (YYYY-MM-DD).',
                        required: false,
                        schema: { type: 'string', format: 'date' }
                    }
                ],
                responses: {
                    200: {
                        description: 'Bookings retrieved successfully.',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    required: ['metadata', 'data', 'bookings'],
                                    properties: {
                                        metadata: {
                                            type: 'object',
                                            required: ['page', 'limit', 'totalItems', 'totalPages'],
                                            properties: {
                                                page: { type: 'integer' },
                                                limit: { type: 'integer', example: 10 },
                                                totalItems: { type: 'integer' },
                                                totalPages: { type: 'integer' },
                                                ticketClass: { type: 'string' },
                                                date: { type: 'string', format: 'date' }
                                            }
                                        },
                                        data: {
                                            type: 'array',
                                            items: { $ref: '#/components/schemas/Booking' }
                                        },
                                        bookings: {
                                            type: 'array',
                                            items: { $ref: '#/components/schemas/Booking' }
                                        }
                                    }
                                }
                            }
                        }
                    },
                    401: { description: 'Authentication is required.' }
                }
            },
            post: {
                tags: ['Bookings'],
                summary: 'Create a booking',
                description: 'A standard user must include a passenger with their account email. Schedule, trip, operating day, and ticket class must exist.',
                operationId: 'createBooking',
                security: [{ sessionCookie: [] }],
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: { $ref: '#/components/schemas/BookingInput' }
                        }
                    }
                },
                responses: {
                    201: { description: 'Booking created successfully.' },
                    400: { description: 'Booking data is invalid.' },
                    401: { description: 'Authentication is required.' },
                    403: { description: 'The booking does not include the signed-in user.' }
                }
            }
        },
        '/api/bookings/{id}': {
            get: {
                tags: ['Bookings'],
                summary: 'Retrieve a booking by ID',
                description: 'Administrators may retrieve any booking; standard users may retrieve only their own.',
                operationId: 'getBookingById',
                security: [{ sessionCookie: [] }],
                parameters: [{
                    name: 'id',
                    in: 'path',
                    required: true,
                    schema: { type: 'string' }
                }],
                responses: {
                    200: {
                        description: 'Booking retrieved successfully.',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    required: ['booking'],
                                    properties: {
                                        booking: { $ref: '#/components/schemas/Booking' }
                                    }
                                }
                            }
                        }
                    },
                    401: { description: 'Authentication is required.' },
                    403: { description: 'The booking belongs to another user.' },
                    404: { description: 'Booking not found.' }
                }
            },
            put: {
                tags: ['Bookings'],
                summary: 'Update a booking',
                description: 'Replaces the booking details. Standard users may update only their own bookings.',
                operationId: 'updateBooking',
                security: [{ sessionCookie: [] }],
                parameters: [{
                    name: 'id',
                    in: 'path',
                    required: true,
                    schema: { type: 'string' }
                }],
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: { $ref: '#/components/schemas/BookingInput' }
                        }
                    }
                },
                responses: {
                    200: { description: 'Booking updated successfully.' },
                    400: { description: 'Booking data is invalid.' },
                    401: { description: 'Authentication is required.' },
                    403: { description: 'The booking belongs to another user.' },
                    404: { description: 'Booking not found.' }
                }
            },
            delete: {
                tags: ['Bookings'],
                summary: 'Delete a booking',
                description: 'Standard users may delete only their own bookings; administrators may delete any booking.',
                operationId: 'deleteBooking',
                security: [{ sessionCookie: [] }],
                parameters: [{
                    name: 'id',
                    in: 'path',
                    required: true,
                    schema: { type: 'string' }
                }],
                responses: {
                    204: { description: 'Booking deleted successfully.' },
                    401: { description: 'Authentication is required.' },
                    403: { description: 'The booking belongs to another user.' },
                    404: { description: 'Booking not found.' }
                }
            }
        },
        '/api/users': {
            get: {
                tags: ['Users'],
                summary: 'List users with pagination',
                operationId: 'listUsers',
                security: [{ sessionCookie: [] }],
                parameters: [
                    {
                        name: 'page',
                        in: 'query',
                        description: 'One-based page number. Each page contains 10 users.',
                        required: false,
                        schema: {
                            type: 'integer',
                            minimum: 1,
                            default: 1
                        }
                    },
                    {
                        name: 'role',
                        in: 'query',
                        description: 'Filter by account role.',
                        required: false,
                        schema: {
                            type: 'string',
                            enum: ['all', 'user', 'admin'],
                            default: 'all'
                        }
                    },
                    {
                        name: 'search',
                        in: 'query',
                        description: 'Case-insensitive search in display name, username, and email.',
                        required: false,
                        schema: {
                            type: 'string',
                            maxLength: 100
                        }
                    }
                ],
                responses: {
                    200: {
                        description: 'Users retrieved successfully.',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    required: ['metadata', 'data'],
                                    properties: {
                                        metadata: {
                                            type: 'object',
                                            required: ['page', 'limit', 'totalItems', 'totalPages', 'role', 'search'],
                                            properties: {
                                                page: { type: 'integer', example: 1 },
                                                limit: { type: 'integer', example: 10 },
                                                totalItems: { type: 'integer', example: 50 },
                                                totalPages: { type: 'integer', example: 5 },
                                                role: { type: 'string', enum: ['all', 'user', 'admin'], example: 'admin' },
                                                search: { type: 'string', example: 'john' }
                                            }
                                        },
                                        data: {
                                            type: 'array',
                                            items: { $ref: '#/components/schemas/User' }
                                        }
                                    }
                                }
                            }
                        }
                    },
                    302: { description: 'Redirected to login when not authenticated.' },
                    400: {
                        description: 'The page parameter must be a positive integer.',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/Error' }
                            }
                        }
                    },
                    403: { description: 'The signed-in user is not an administrator.' }
                }
            }
        }
    },
    components: {
        securitySchemes: {
            sessionCookie: {
                type: 'apiKey',
                in: 'cookie',
                name: 'kizuna_session',
                description: 'Swagger UI sends the current same-origin session cookie automatically. Sign in to the app in this browser first.'
            }
        },
        schemas: {
            Train: {
                type: 'object',
                properties: {
                    id: { type: 'string', example: 'series-e353' },
                    name: { type: 'string', example: 'Series E353 Limited Express' },
                    operator: { type: 'string', example: 'JR East' },
                    imageUrl: { type: 'string' },
                    imageAlt: { type: 'string' },
                    type: { type: 'string' },
                    maxSpeedKmh: { type: 'integer' },
                    capacity: { type: 'integer' },
                    powerSource: { type: 'string' },
                    bestFor: { type: 'string' },
                    description: { type: 'string' }
                }
            },
            Booking: {
                type: 'object',
                properties: {
                    id: { type: 'string' },
                    selectedDay: { type: 'string', format: 'date' },
                    ticketClass: { type: 'string' },
                    passengers: {
                        type: 'array',
                        items: {
                            type: 'object',
                            properties: {
                                firstName: { type: 'string' },
                                email: { type: 'string', format: 'email' }
                            }
                        }
                    }
                }
            },
            BookingInput: {
                type: 'object',
                required: ['scheduleId', 'tripId', 'ticketClass', 'selectedDay', 'passengers'],
                properties: {
                    scheduleId: { type: 'integer', example: 1 },
                    tripId: { type: 'string', example: 'alpine-panorama' },
                    ticketClass: { type: 'string', example: 'premium' },
                    selectedDay: { type: 'string', example: 'monday' },
                    passengers: {
                        type: 'array',
                        minItems: 1,
                        maxItems: 8,
                        items: {
                            type: 'object',
                            required: ['firstName', 'lastName', 'email', 'phone'],
                            properties: {
                                firstName: { type: 'string' },
                                lastName: { type: 'string' },
                                email: { type: 'string', format: 'email' },
                                phone: { type: 'string' }
                            }
                        }
                    }
                }
            },
            User: {
                type: 'object',
                properties: {
                    _id: { type: 'string' },
                    displayName: { type: 'string' },
                    email: { type: 'string', format: 'email' },
                    role: { type: 'string', enum: ['user', 'admin'] },
                    createdAt: { type: 'string', format: 'date-time' }
                }
            },
            Error: {
                type: 'object',
                required: ['error'],
                properties: {
                    error: { type: 'string' }
                }
            }
        }
    }
};

export default openApiDocument;
