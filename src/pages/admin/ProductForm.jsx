import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Upload, X, Star } from 'lucide-react';
import { adminService } from '../../services/adminService';
import { useAdminData } from '../../hooks/useAdminData';
import { PageHeading, DataState } from '../../components/admin/AdminUI';

const blank = { name:'', price:'', oldPrice:'', description:'', gender:'women', images:[], stock_by_size:{}, sku:'', display_order:0 };
export default function ProductForm() {
    const { id } = useParams(), navigate = useNavigate(), { reload, products } = useAdminData();
    const [form, setForm] = useState(blank), [originalStock, setOriginalStock] = useState(null), [fetching, setFetching] = useState(Boolean(id)), [loadError, setLoadError] = useState(''), [error, setError] = useState(''), [busy, setBusy] = useState(false), [uploading, setUploading] = useState(false);
    const featuredEnabled = form.is_featured !== undefined || products.some(product => product.is_featured !== undefined);
    const [uploadStats, setUploadStats] = useState([]);
    const [uploadProgress, setUploadProgress] = useState('');
    const [compressImages, setCompressImages] = useState(true);
    const [size, setSize] = useState(''), [quantity, setQuantity] = useState(1);
    useEffect(() => {
        if (!id) return;
        let active = true;
        adminService.getProduct(id).then(product => { if (active) { setForm({ ...blank,...product, images: product.images || [], sku: product.sku || '' }); setOriginalStock(product.stock_by_size ?? null); } }).catch(err => { if (active) setLoadError(err.message); }).finally(() => { if (active) setFetching(false); });
        return () => { active = false; };
    }, [id]);
    const update = e => setForm({ ...form,[e.target.name]:e.target.value });
    const upload = async e => {
        const files = [...e.target.files]; e.target.value = ''; setUploading(true); setError('');
        if (files.length + form.images.length > 30) { setError('A product can have at most 30 images.'); setUploading(false); return; }
        const failures = [];
        try {
            for (const [index, file] of files.entries()) {
                setUploadProgress(`${compressImages ? 'Optimizing and uploading' : 'Uploading original'} ${index + 1}/${files.length}: ${file.name}`);
                try {
                    const result = await adminService.uploadImage(file, { compress: compressImages });
                    setForm(previous => ({ ...previous, images:[...previous.images, result.url] }));
                    setUploadStats(previous => [...previous, { name:file.name, ...result }]);
                } catch (err) { failures.push(`${file.name}: ${err.message}`); }
            }
            setError(failures.join(' '));
        } finally { setUploading(false); setUploadProgress(''); }

    };
    const save = async e => {
        e.preventDefault();
        if (size.trim()) { setError('Add or clear the new size before saving.'); return; }
        setBusy(true); setError('');
        try {
            const payload = { name:form.name, description:form.description || '', gender:form.gender, sku:form.sku || '', display_order:Number(form.display_order || 0), price:Number(form.price), oldPrice:form.oldPrice === '' || form.oldPrice == null ? null : Number(form.oldPrice), images:form.images, stock_by_size: Object.fromEntries(Object.entries(form.stock_by_size || {}).map(([s,q]) => [s,Number(q)])) };
            delete payload.display_order;
            if (featuredEnabled) { payload.is_featured = Boolean(form.is_featured); payload.featured_order = Number(form.featured_order || 0); }
            if (!payload.sku) { if (id) payload.sku = null; else delete payload.sku; }
            if (id) await adminService.updateProduct(id, { ...payload,expectedStock:originalStock }); else await adminService.createProduct(payload);
            reload(); navigate('/admin/products');
        } catch (err) { setError(err.message); } finally { setBusy(false); }
    };
    return <><PageHeading title={id ? 'Edit product' : 'Create a product'} description="Make every detail count. Build a product your customers will love."><Link className="admin-button" to="/admin/products"><ArrowLeft size={15}/>Back to products</Link></PageHeading><DataState loading={fetching} error={loadError} reload={() => window.location.reload()}/>{!fetching && !loadError && <form onSubmit={save}><fieldset disabled={busy} className="min-w-0"><div className="admin-form-grid"><div className="space-y-6"><section className="admin-panel admin-form-section"><h2>Product details</h2><div className="admin-field"><label htmlFor="product-name">Product name</label><input id="product-name" className="admin-input" name="name" value={form.name} onChange={update} required maxLength={250}/></div><div className="admin-field"><label htmlFor="product-description">Description</label><textarea id="product-description" name="description" value={form.description || ''} onChange={update} rows={5}/></div><div className="grid sm:grid-cols-2 gap-4"><div><label htmlFor="product-category">Category</label><select id="product-category" className="admin-select capitalize" name="gender" value={form.gender} onChange={update}>{[...new Set(['women','men','kids','baby','footwear','lingerie',form.gender].filter(Boolean))].map(g => <option key={g}>{g}</option>)}</select></div><div><label htmlFor="product-sku">SKU</label><input id="product-sku" className="admin-input" name="sku" value={form.sku || ''} onChange={update}/></div></div></section>
        <section className="admin-panel admin-form-section"><div className="flex justify-between items-center mb-5"><h2 className="!mb-0">Product images</h2><span className="admin-muted">{form.images.length}/30 images</span></div><button type="button" role="switch" aria-checked={compressImages} disabled={uploading} onClick={() => setCompressImages(value => !value)} className="admin-button mb-3">{compressImages ? 'Compression on — click to upload originals' : 'Compression off — upload originals'}</button><label className="block border-2 border-dashed border-slate-200 rounded-xl p-7 text-center cursor-pointer"><Upload className="mx-auto text-brand-blue mb-2" size={25}/><span className="admin-link" role="status">{uploading ? uploadProgress || 'Preparing images...' : 'Choose images to upload'}</span><span className="admin-muted block mt-2">{compressImages ? 'JPEG, PNG, WebP, GIF, AVIF · converted to WebP up to 150 KB (target 40-80 KB). Animated images use a still frame.' : 'Original JPEG, PNG, WebP, GIF or AVIF up to 3 MB each. No resizing, conversion or compression.'}</span><input type="file" className="sr-only" multiple accept="image/jpeg,image/png,image/webp,image/gif,image/avif,.avif" onChange={upload} disabled={uploading || form.images.length >= 30}/></label><ul className="admin-muted mt-3 space-y-1" aria-live="polite">{uploadStats.map((stats, index) => <li key={index}>{stats.name}{stats.compressed === false ? ' (original)' : ''}: {(stats.originalSize / 1000).toFixed(1)} KB to {(stats.compressedSize / 1000).toFixed(1)} KB; {stats.percentSaved >= 0 ? `${stats.percentSaved.toFixed(1)}% saved` : `${Math.abs(stats.percentSaved).toFixed(1)}% larger`}</li>)}</ul><div className="grid grid-cols-3 sm:grid-cols-4 gap-3 mt-5">{form.images.map((url,i) => <div key={`${url}-${i}`} className="relative rounded-lg overflow-hidden border"><img src={url} alt={`Product image ${i+1}`} className="w-full aspect-[3/4] object-cover"/><button type="button" aria-label={`Remove image ${i+1}`} className="absolute top-1 right-1 bg-white rounded-full p-1" onClick={() => setForm({ ...form,images:form.images.filter((_,index) => index !== i) })}><X size={13}/></button><button type="button" className="absolute bottom-1 left-1 right-1 bg-white/95 text-[10px] rounded p-1 flex justify-center gap-1" onClick={() => setForm({ ...form,images:[url,...form.images.filter((_,index) => index !== i)] })}><Star size={12}/>{i === 0 ? 'Cover image' : 'Make cover'}</button></div>)}</div></section></div>
        <div className="space-y-6"><section className="admin-panel admin-form-section"><h2>Featured Picks</h2>{featuredEnabled ? <><label className="!flex items-center gap-2 mb-4"><input type="checkbox" className="!w-auto admin-check" checked={Boolean(form.is_featured)} onChange={e => setForm({ ...form,is_featured:e.target.checked })}/>Show in homepage Featured Picks</label><label htmlFor="featured-order">Featured position</label><input id="featured-order" className="admin-input mb-3" type="number" min="0" step="1" value={form.featured_order ?? 0} onChange={e => setForm({ ...form,featured_order:e.target.value })}/><p className="admin-muted mb-6">The first four selected products are shown. Lower positions appear first.</p></> : <p className="admin-muted mb-6">Featured Picks controls become available after the featured-picks database migration.</p>}<h2>Pricing</h2><div className="admin-field"><label htmlFor="product-price">Selling price (EGP)</label><input id="product-price" className="admin-input" name="price" type="number" min="0" step="0.01" value={form.price} onChange={update} required/></div><div className="admin-field"><label htmlFor="product-old-price">Compare-at price (optional)</label><input id="product-old-price" className="admin-input" name="oldPrice" type="number" min="0" step="0.01" value={form.oldPrice ?? ''} onChange={update}/></div><p className="admin-muted">Manage display positions by category on the Products page. New products appear at the end.</p></section>
        <section className="admin-panel admin-form-section"><h2>Sizes & inventory</h2><p className="admin-muted mb-5">Available units per size. Saved quantities are checked against concurrent checkout updates.</p><div className="space-y-3">{Object.entries(form.stock_by_size || {}).map(([s,q]) => <div className="admin-actions" key={s}><label className="flex-1 !mb-0">{s}</label><input aria-label={`Stock for ${s}`} className="admin-input !w-20" type="number" min="0" step="1" required value={q} onChange={e => setForm({ ...form,stock_by_size:{ ...form.stock_by_size,[s]:e.target.value } })}/><button type="button" aria-label={`Remove size ${s}`} onClick={() => setForm({ ...form,stock_by_size:Object.fromEntries(Object.entries(form.stock_by_size).filter(([key]) => key !== s)) })}><X size={15}/></button></div>)}</div><div className="admin-actions mt-5"><input className="admin-input" aria-label="New size" placeholder="Size" value={size} maxLength={40} onChange={e => setSize(e.target.value)}/><input className="admin-input" aria-label="New size quantity" type="number" min="0" step="1" value={quantity} onChange={e => setQuantity(e.target.value)}/><button type="button" className="admin-button" disabled={!size.trim() || quantity === '' || Number(quantity) < 0 || !Number.isInteger(Number(quantity))} onClick={() => { setForm({ ...form, stock_by_size:{ ...form.stock_by_size,[size.trim()]:Number(quantity) } }); setSize(''); }}>Add</button></div></section></div></div>
        {error && <p className="admin-alert mt-5" role="alert">{error}</p>}<div className="admin-actions justify-end mt-7"><Link to="/admin/products" className="admin-button">Cancel</Link><button type="submit" className="admin-button button-primary" disabled={busy || uploading}>{busy ? 'Saving product…' : 'Save product'}</button></div></fieldset></form>}</>;
}
