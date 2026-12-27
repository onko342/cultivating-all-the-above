"use strict";

//Windows that can be dragged by their header and resized from every edge and corner.
//Expected HTML: .floating-window > .floating-window-header + .floating-window-content

const visible_margin = 80; //px of the header that always stay on screen horizontally, so the window can be dragged back
const resize_directions = ["n", "e", "s", "w", "ne", "se", "sw", "nw"];

//Calls onMove(dx, dy) with the distance from the starting point until the pointer is released
function trackPointer(event, element, onMove) {
    const { clientX: start_x, clientY: start_y, pointerId: pointer_id } = event;
    element.setPointerCapture(pointer_id); //keeps the events coming when the pointer leaves the element

    function move(move_event) {
        if (move_event.pointerId === pointer_id) onMove(move_event.clientX - start_x, move_event.clientY - start_y);
    }
    function stop(stop_event) {
        if (stop_event.pointerId !== pointer_id) return;
        element.removeEventListener("pointermove", move);
        element.removeEventListener("pointerup", stop);
        element.removeEventListener("pointercancel", stop);
    }
    element.addEventListener("pointermove", move);
    element.addEventListener("pointerup", stop);
    element.addEventListener("pointercancel", stop);
}

/**
 * Makes a window draggable and resizable. Its height follows its contents until the player changes the height.
 * @param {HTMLElement} element The .floating-window element
 * @param {Object} options
 * @param {number} options.min_width Smallest width in px. There is no maximum
 * @param {number} options.min_height Smallest height in px. There is no maximum
 * @returns {{ open: () => void, close: () => void, isOpen: () => boolean }}
 */
export function makeFloatingWindow(element, { min_width, min_height }) {
    const header = element.querySelector(":scope > .floating-window-header");
    let was_placed = false;

    function moveTo(left, top) {
        const max_left = document.documentElement.clientWidth - visible_margin;
        const max_top = document.documentElement.clientHeight - header.offsetHeight;
        element.style.left = `${Math.max(visible_margin - element.offsetWidth, Math.min(left, max_left))}px`;
        element.style.top = `${Math.max(0, Math.min(top, max_top))}px`;
    }

    function keepReachable() {
        const { left, top } = element.getBoundingClientRect();
        moveTo(left, top);
    }

    function resize(direction, start, dx, dy) {
        if (direction.includes("e")) {
            element.style.width = `${Math.max(min_width, start.width + dx)}px`;
        }
        if (direction.includes("w")) {
            const width = Math.max(min_width, start.width - dx);
            element.style.width = `${width}px`;
            element.style.left = `${start.right - width}px`;
        }
        if (direction.includes("s") || direction.includes("n")) element.style.maxHeight = "none"; //the player decides from now on
        if (direction.includes("s")) {
            element.style.height = `${Math.max(min_height, start.height + dy)}px`;
        }
        if (direction.includes("n")) {
            const top = Math.max(0, Math.min(start.top + dy, start.bottom - min_height));
            element.style.height = `${start.bottom - top}px`;
            element.style.top = `${top}px`;
        }
    }

    header.addEventListener("pointerdown", (event) => {
        if (event.button !== 0 || event.target.closest("button")) return;
        const { left, top } = element.getBoundingClientRect();
        trackPointer(event, header, (dx, dy) => moveTo(left + dx, top + dy));
    });

    resize_directions.forEach((direction) => {
        const resize_handle = document.createElement("div");
        resize_handle.className = `resize-handle resize-handle-${direction}`;
        resize_handle.addEventListener("pointerdown", (event) => {
            if (event.button !== 0) return;
            const start = element.getBoundingClientRect();
            trackPointer(event, resize_handle, (dx, dy) => {
                resize(direction, start, dx, dy);
                keepReachable();
            });
        });
        element.appendChild(resize_handle);
    });

    window.addEventListener("resize", () => {
        if (!element.hidden) keepReachable();
    });

    return {
        open: () => {
            element.hidden = false;
            if (was_placed) {
                keepReachable();
                return;
            }
            was_placed = true;
            moveTo(
                Math.max(0, (document.documentElement.clientWidth - element.offsetWidth) / 2),
                (document.documentElement.clientHeight - element.offsetHeight) / 2,
            );
        },
        close: () => element.hidden = true,
        isOpen: () => !element.hidden,
    };
}
