import { lazy, Suspense, useEffect, useState } from "react";

import api from "@/lib/api";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

const LocationMap = lazy(() => import("./LocationMap"));

const Placeholder = ({ children }) => (
  <div className="flex h-72 items-center justify-center px-6 text-center text-sm text-muted-foreground">
    {children}
  </div>
);

const PropertyMapDialog = ({ property, open, onOpenChange }) => {
  // { coords } or { failed: true } once the lookup has answered.
  const [location, setLocation] = useState(null);
  const hasCoords = !!location?.coords;

  useEffect(() => {
    // Looked up once per card: the endpoint allows only a few lookups per visitor.
    if (!open || hasCoords) return;

    const controller = new AbortController();
    api
      .get(`/api/properties/${property._id}/location`, { signal: controller.signal })
      .then(({ data }) => setLocation({ coords: { lat: data.lat, lng: data.lng } }))
      .catch(() => {
        if (!controller.signal.aborted) setLocation({ failed: true });
      });

    return () => controller.abort();
  }, [open, hasCoords, property._id]);

  const coords = location?.coords;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>מיקום הנכס</DialogTitle>
          <DialogDescription>
            {property.street}, {property.city}
          </DialogDescription>
        </DialogHeader>

        {!location && <Placeholder>טוען מפה…</Placeholder>}

        {location?.failed && <Placeholder>לא ניתן היה לאתר את מיקום הנכס במפה</Placeholder>}

        {coords && (
          <div className="h-72 w-full overflow-hidden rounded-xl">
            <Suspense fallback={<Placeholder>טוען מפה…</Placeholder>}>
              <LocationMap {...coords} label={`${property.street}, ${property.city}`} />
            </Suspense>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default PropertyMapDialog;
