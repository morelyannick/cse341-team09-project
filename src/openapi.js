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
        },
        '/api/users/{id}': {
            parameters: [
                {
                    name: 'id',
                    in: 'path',
                    required: true,
                    description: 'MongoDB ID of the user.',
                    schema: { type: 'string', pattern: '^[a-fA-F0-9]{24}$' }
                }
            ],
            patch: {
                tags: ['Users'],
                summary: 'Update a user account',
                description: 'Administrators may update any user. Other authenticated users may update only their own account. Account roles cannot be changed through this endpoint.',
                operationId: 'updateUser',
                security: [{ sessionCookie: [] }],
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                minProperties: 1,
                                additionalProperties: false,
                                properties: {
                                    displayName: {
                                        type: 'string',
                                        minLength: 1,
                                        maxLength: 100
                                    },
                                    email: {
                                        type: 'string',
                                        format: 'email',
                                        maxLength: 254
                                    }
                                }
                            }
                        }
                    }
                },
                responses: {
                    200: {
                        description: 'User updated successfully.',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: {
                                        message: { type: 'string' },
                                        user: { $ref: '#/components/schemas/User' }
                                    }
                                }
                            }
                        }
                    },
                    302: { description: 'Redirected to login when not authenticated.' },
                    400: {
                        description: 'Invalid user ID, request body, or update fields.',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/Error' }
                            }
                        }
                    },
                    403: {
                        description: 'The signed-in user is not permitted to update this account.',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/Error' }
                            }
                        }
                    },
                    404: {
                        description: 'The requested user does not exist.',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/Error' }
                            }
                        }
                    },
                    409: {
                        description: 'The email address is already in use.',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/Error' }
                            }
                        }
                    }
                }
            },
            delete: {
                tags: ['Users'],
                summary: 'Delete a user account',
                description: 'Administrators may delete other user accounts. Users may delete their own accounts. Administrators cannot delete themselves or the last administrator account.',
                operationId: 'deleteUser',
                security: [{ sessionCookie: [] }],
                responses: {
                    200: {
                        description: 'User deleted successfully.',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: {
                                        message: { type: 'string' },
                                        loggedOut: { type: 'boolean' }
                                    }
                                }
                            }
                        }
                    },
                    302: { description: 'Redirected to login when not authenticated.' },
                    400: {
                        description: 'The supplied user ID is invalid.',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/Error' }
                            }
                        }
                    },
                    403: {
                        description: 'The signed-in user is not permitted to delete this account.',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/Error' }
                            }
                        }
                    },
                    404: {
                        description: 'The requested user does not exist.',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/Error' }
                            }
                        }
                    },
                    409: {
                        description: 'An administrator cannot delete their own account or the last administrator account.',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/Error' }
                            }
                        }
                    }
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
